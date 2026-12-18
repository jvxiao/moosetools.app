/**
 * 全站爬取引擎。付费层用：发现同域 URL → 去重 → 并发逐页 auditPage →
 * 批次与每页结果入库。不做 JS 渲染，读的是服务端返回的 HTML，和单页检查一致。
 *
 * 与免费样本扫描（lib/sample.ts）的差别：
 * - 页面上限按计划档位（最高 500），不是固定 10；
 * - 结果落库成可回看、可对比的批次，不是一次性汇总；
 * - 发现入口优先 sitemap，首页内链作为兜底，跟一层 sitemap index。
 */
import { auditPage, normalizeUrl, type AuditResult } from './audit';
import { UA } from './inspect/core';
import {
  addCrawlPages,
  createCrawl,
  failCrawl,
  finishCrawl,
  getCrawl,
  touchSiteLastCrawled,
  type CrawlPageRow,
  type CrawlRow,
  type IssueBrief,
} from './sites';

const CONCURRENCY = 5;
const BUDGET_MS = 120_000;

const ASSET_EXT =
  /\.(css|js|mjs|json|xml|txt|map|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|pdf|zip|mp4|webm)$/i;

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

async function discover(origin: string, homeHtml: string | null, maxPages: number): Promise<string[]> {
  const seen = new Set<string>();
  const urls: string[] = [];
  const originHost = new URL(origin).host;

  const push = (raw: string) => {
    try {
      const url = new URL(raw);
      if (url.host !== originHost) return;
      url.hash = '';
      const clean = url.toString();
      if (seen.has(clean) || !isPageUrl(clean)) return;
      seen.add(clean);
      urls.push(clean);
    } catch {
      /* 坏 URL 跳过 */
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
    if (/<sitemapindex/i.test(xml)) {
      for (const child of locs(xml).slice(0, 3)) {
        const childXml = await fetchText(child);
        if (!childXml) continue;
        for (const loc of locs(childXml)) push(loc);
      }
      continue;
    }
    for (const loc of locs(xml)) push(loc);
  }

  if (urls.length <= 1 && homeHtml) {
    for (const match of homeHtml.matchAll(/href=["']([^"']+)["']/gi)) {
      try {
        push(new URL(match[1], origin).toString());
      } catch {
        /* ignore */
      }
    }
  }

  return urls.slice(0, maxPages);
}

function briefIssues(result: AuditResult): IssueBrief[] {
  return result.issues.map((issue) => ({
    id: issue.id,
    label: issue.label,
    severity: issue.severity,
    detail: issue.detail,
  }));
}

function worstLabels(result: AuditResult): string[] {
  const high = result.issues.filter((i) => i.severity === 'high').map((i) => i.label);
  const rest = result.issues.filter((i) => i.severity !== 'high').map((i) => i.label);
  return [...high, ...rest].slice(0, 3);
}

export type CrawlInput = {
  email: string;
  siteId: string | null;
  host: string;
  startUrl: string;
  maxPages: number;
  trigger: 'manual' | 'cron';
};

export type CrawlOutcome =
  | { ok: true; crawl: CrawlRow; pages: CrawlPageRow[]; found: number }
  | { ok: false; code: 'upstream' | 'invalid-url'; error: string };

export async function runCrawl(input: CrawlInput): Promise<CrawlOutcome> {
  let parsed: URL;
  try {
    parsed = normalizeUrl(input.startUrl);
  } catch (error) {
    return { ok: false, code: 'invalid-url', error: (error as Error).message };
  }
  const origin = parsed.origin;
  const started = Date.now();

  const created = await createCrawl({
    email: input.email,
    siteId: input.siteId,
    host: input.host,
    trigger: input.trigger,
  });
  if (!created.ok) return { ok: false, code: 'upstream', error: 'could not open crawl batch' };
  const crawl = created.data;

  try {
    let homeHtml: string | null = null;
    try {
      homeHtml = await fetchText(parsed.toString());
    } catch {
      homeHtml = null;
    }

    const targets = await discover(origin, homeHtml, input.maxPages);
    const found = targets.length;
    const pages: CrawlPageRow[] = [];
    let cursor = 0;

    async function worker() {
      while (cursor < targets.length) {
        const url = targets[cursor++];
        if (Date.now() - started > BUDGET_MS) {
          pages.push({
            id: '',
            crawlId: crawl.id,
            url,
            status: 0,
            score: 0,
            grade: 'Skipped',
            issuesCount: 0,
            high: 0,
            medium: 0,
            low: 0,
            issues: [],
            worst: [],
            ms: 0,
            error: 'skipped: time budget',
          });
          continue;
        }

        try {
          const result = await auditPage(url);
          pages.push({
            id: '',
            crawlId: crawl.id,
            url: result.finalUrl,
            status: result.status,
            score: result.score,
            grade: result.grade,
            issuesCount: result.issues.length,
            high: result.counts.high,
            medium: result.counts.medium,
            low: result.counts.low,
            issues: briefIssues(result),
            worst: worstLabels(result),
            ms: result.ms,
            error: null,
          });
        } catch (error) {
          pages.push({
            id: '',
            crawlId: crawl.id,
            url,
            status: 0,
            score: 0,
            grade: 'Failed',
            issuesCount: 0,
            high: 0,
            medium: 0,
            low: 0,
            issues: [],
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

    const summary = {
      discoveredFrom: homeHtml ? 'sitemap-or-links' : 'unreachable',
      found,
      high: pages.reduce((sum, p) => sum + p.high, 0),
      medium: pages.reduce((sum, p) => sum + p.medium, 0),
      low: pages.reduce((sum, p) => sum + p.low, 0),
      common: [...tally.entries()]
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5),
      tookMs: Date.now() - started,
    };

    await addCrawlPages(crawl.id, pages);
    await finishCrawl(crawl.id, {
      pageCount: pages.length,
      averageScore: average,
      grade: gradeFor(average),
      summary,
    });
    if (input.siteId) await touchSiteLastCrawled(input.siteId);

    const finished = (await getCrawl(crawl.id)) ?? crawl;
    return { ok: true, crawl: finished, pages, found };
  } catch (error) {
    await failCrawl(crawl.id, (error as Error).message);
    return { ok: false, code: 'upstream', error: (error as Error).message };
  }
}
