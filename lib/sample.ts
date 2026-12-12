/**
 * 免费样本扫描：从 sitemap 里取最多 N 个 URL，各跑一遍单页检查，汇总成一个站点快照。
 *
 * 这不是「全站爬取」。全站爬取要排队、要去重、要按计划重跑、要和上周对比——那是付费层的事。
 * 这里只回答一个问题：这个站现在整体是什么状态，最烂的几页是哪几页。
 *
 * 三个刻意的限制：
 * - 页面数硬上限 10。v1 的承诺是「免费层按站点大小分界」，那就得有个数字。
 * - 并发 4。再多会把小站打挂，而被打挂的站点测出来的分数毫无意义。
 * - 总耗时预算 45 秒。超时的页跳过并标出来，不假装它通过了。
 */
import { auditPage, normalizeUrl } from '@/lib/audit';
import { UA } from '@/lib/inspect/core';

export const SAMPLE_SIZE = 10;
const CONCURRENCY = 4;
const BUDGET_MS = 45_000;

export type SamplePage = {
  url: string;
  status: number;
  score: number;
  grade: string;
  issues: number;
  high: number;
  /** 最严重的三条，用来在表格里说清楚「这页烂在哪」 */
  worst: string[];
  ms: number;
  error?: string;
};

export type SampleResult = {
  ok: true;
  host: string;
  /** 我们是从哪拿到的 URL 列表：sitemap / 首页内链 */
  discoveredFrom: 'sitemap' | 'links';
  found: number;
  scanned: number;
  average: number;
  grade: string;
  pages: SamplePage[];
  /** 所有页面里出现最多的规则，按次数排序 */
  common: { label: string; count: number }[];
  tookMs: number;
};

function gradeFor(score: number): string {
  if (score >= 90) return 'Good';
  if (score >= 70) return 'Needs work';
  if (score >= 50) return 'Risky';
  return 'Broken';
}

async function fetchText(url: string, timeout = 8000): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: 'text/html,application/xml,text/plain,*/*' },
      signal: AbortSignal.timeout(timeout),
      redirect: 'follow',
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function locs(xml: string): string[] {
  const out: string[] = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml)) !== null) out.push(match[1]);
  return out;
}

/** 首页上的链接里混着 CSS、JS、图标和埋点脚本，它们不是页面，扫了只会产出「缺 title」这种噪音 */
const ASSET_EXT =
  /\.(css|js|mjs|json|xml|txt|map|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|pdf|zip|mp4|webm)$/i;

function isPageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.pathname.startsWith('/_next') || url.pathname.startsWith('/api/')) return false;
    if (ASSET_EXT.test(url.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

/**
 * 候选 URL 的两个来源，按可靠性排序：
 * sitemap 是站点自己声明的清单，首页内链是它实际承认的入口。
 * 只跟一层 sitemap index，不做递归——一个 index 套 index 的站点不该让免费扫描跑成爬虫。
 */
async function discover(origin: string, homeHtml: string | null): Promise<{
  urls: string[];
  from: 'sitemap' | 'links';
}> {
  const seen = new Set<string>();
  const urls: string[] = [];

  const push = (raw: string) => {
    try {
      const url = new URL(raw);
      if (url.host !== new URL(origin).host) return;
      url.hash = '';
      const clean = url.toString();
      if (seen.has(clean) || !isPageUrl(clean)) return;
      seen.add(clean);
      urls.push(clean);
    } catch {
      /* 坏 URL 直接跳过 */
    }
  };

  push(origin);

  const robots = await fetchText(`${origin}/robots.txt`);
  const sitemapUrls = robots
    ? [...robots.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1])
    : [];
  if (sitemapUrls.length === 0) sitemapUrls.push(`${origin}/sitemap.xml`);

  for (const sitemapUrl of sitemapUrls.slice(0, 3)) {
    const xml = await fetchText(sitemapUrl);
    if (!xml) continue;

    // sitemap index：只展开一层
    if (/<sitemapindex/i.test(xml)) {
      const children = locs(xml).slice(0, 3);
      for (const child of children) {
        const childXml = await fetchText(child);
        if (!childXml) continue;
        for (const loc of locs(childXml)) push(loc);
      }
      continue;
    }

    for (const loc of locs(xml)) push(loc);
  }

  if (urls.length > 1) {
    return { urls: urls.slice(0, 200), from: 'sitemap' };
  }

  // 没有 sitemap（或只有一个首页）：退回到首页上的同域链接
  if (homeHtml) {
    for (const match of homeHtml.matchAll(/href=["']([^"']+)["']/gi)) {
      try {
        push(new URL(match[1], origin).toString());
      } catch {
        /* ignore */
      }
    }
  }

  return { urls: urls.slice(0, 200), from: 'links' };
}

export async function sampleSite(input: string): Promise<SampleResult> {
  const started = Date.now();
  const parsed = normalizeUrl(input);
  const origin = parsed.origin;

  let homeHtml: string | null = null;
  try {
    homeHtml = await fetchText(parsed.toString());
  } catch {
    homeHtml = null;
  }

  const { urls, from } = await discover(origin, homeHtml);

  // 首页优先，其余均匀取样：sitemap 往往按时间排序，取前 10 条等于只扫了最近的三篇博客
  const home = parsed.toString();
  const rest = urls.filter((url) => url !== home && url !== `${origin}/` && url !== origin);
  const pool = rest.length > SAMPLE_SIZE - 1 ? spread(rest, SAMPLE_SIZE - 1) : rest;
  const targets = [parsed.toString(), ...pool].slice(0, SAMPLE_SIZE);

  const pages: SamplePage[] = [];
  let cursor = 0;

  async function worker() {
    while (cursor < targets.length) {
      const index = cursor++;
      const url = targets[index];

      if (Date.now() - started > BUDGET_MS) {
        pages.push({
          url,
          status: 0,
          score: 0,
          grade: 'Skipped',
          issues: 0,
          high: 0,
          worst: [],
          ms: 0,
          error: 'skipped: time budget',
        });
        continue;
      }

      try {
        const result = await auditPage(url);
        pages.push({
          url,
          status: result.status,
          score: result.score,
          grade: result.grade,
          issues: result.issues.length,
          high: result.counts.high,
          worst: result.issues
            .filter((issue) => issue.severity === 'high')
            .slice(0, 2)
            .map((issue) => issue.label)
            .concat(
              result.issues.filter((issue) => issue.severity !== 'high').slice(0, 1).map((i) => i.label)
            )
            .slice(0, 3),
          ms: result.ms,
        });
      } catch (error) {
        pages.push({
          url,
          status: 0,
          score: 0,
          grade: 'Failed',
          issues: 0,
          high: 0,
          worst: [],
          ms: 0,
          error: (error as Error).message.slice(0, 120),
        });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, targets.length) }, worker));

  const scanned = pages.filter((page) => !page.error);
  const average = scanned.length
    ? Math.round(scanned.reduce((sum, page) => sum + page.score, 0) / scanned.length)
    : 0;

  const tally = new Map<string, number>();
  for (const page of pages) {
    for (const label of page.worst) tally.set(label, (tally.get(label) ?? 0) + 1);
  }

  return {
    ok: true,
    host: parsed.host,
    discoveredFrom: from,
    found: urls.length,
    scanned: scanned.length,
    average,
    grade: gradeFor(average),
    pages: pages.sort((a, b) => a.score - b.score),
    common: [...tally.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    tookMs: Date.now() - started,
  };
}

/** 均匀取样：直接切前 N 条会让「最近发的文章」占满样本 */
function spread<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  const step = items.length / count;
  const out: T[] = [];
  for (let i = 0; i < count; i += 1) out.push(items[Math.floor(i * step)]);
  return out;
}