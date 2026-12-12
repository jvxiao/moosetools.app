import { parseHtml, type PageFacts } from './html';
import { runRules, type AuditContext, type Issue } from './rules';
import { scoreIssues, type ScoreResult } from './score';

const UA = 'Mozilla/5.0 (compatible; MooseCheck/0.1; +https://moosetools.app/site-audit/)';
const MAX_BYTES = 3_000_000;
const MAX_REDIRECTS = 4;
const PAGE_TIMEOUT = 9000;
const LINK_TIMEOUT = 3500;
const LINK_BUDGET = 6000;
const MAX_LINK_CHECKS = 12;
const LINK_CONCURRENCY = 6;

export class AuditError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export type AuditResult = {
  ok: true;
  requestedUrl: string;
  finalUrl: string;
  host: string;
  status: number;
  redirects: string[];
  fetchedAt: string;
  ms: number;
  bytes: number;
  score: number;
  grade: ScoreResult['grade'];
  counts: ScoreResult['counts'];
  issues: Issue[];
  summary: {
    title: string | null;
    description: string | null;
    h1: string[];
    canonical: string | null;
    images: number;
    imagesWithoutAlt: number;
    words: number;
    linksFound: number;
    linksChecked: number;
    jsonLdBlocks: number;
  };
  /** 由路由注入，不是抓页面抓到的：这一小时还剩几次。分享快照不包含它。 */
  quota?: { remaining: number; limit: number };
};

const PRIVATE_V4 = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^22[4-9]\./,
  /^2[3-5]\d\./,
];

/**
 * SSRF 防护。拦住明显的回环、内网、链路本地地址。
 * 注意：这一步不解析 DNS，理论上存在 DNS rebinding 绕过；配合限流与「只允许 80/443」
 * 把风险压到可接受范围，等有了独立 worker 再上 DNS 解析后的二次校验。
 */
function assertPublicTarget(url: URL): void {
  const host = url.hostname.toLowerCase();

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AuditError('invalid-url', 'Only http and https URLs can be checked.');
  }
  if (!host.includes('.')) {
    throw new AuditError('invalid-target', 'That does not look like a public domain.');
  }
  if (/(^|\.)(localhost|local|internal|localdomain)$/.test(host)) {
    throw new AuditError('invalid-target', 'Private hostnames cannot be checked.');
  }
  if (PRIVATE_V4.some((re) => re.test(host))) {
    throw new AuditError('invalid-target', 'Private IP addresses cannot be checked.');
  }
  if (host.startsWith('[') || host.includes(':')) {
    throw new AuditError('invalid-target', 'IPv6 literals cannot be checked yet.');
  }
  const port = url.port;
  if (port && port !== '80' && port !== '443') {
    throw new AuditError('invalid-target', 'Only ports 80 and 443 can be checked.');
  }
}

export function normalizeUrl(input: string): URL {
  const raw = input.trim();
  if (!raw) throw new AuditError('invalid-url', 'Enter a URL first.');
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new AuditError('invalid-url', 'That is not a parseable URL.');
  }
  url.hash = '';
  assertPublicTarget(url);
  return url;
}

type PageResponse = {
  html: string;
  status: number;
  finalUrl: string;
  redirects: string[];
  bytes: number;
};

/**
 * 单次重试。真实的网络抖动（TLS 握手被中断、连接被重置）在服务端并不罕见，
 * 重试一次能把「偶发失败」和「对方真的挂了」区分开，成本只有 300ms。
 */
async function fetchWithRetry(url: string, signal: AbortSignal): Promise<Response> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await fetch(url, {
        redirect: 'manual',
        signal,
        headers: {
          'user-agent': UA,
          accept: 'text/html,application/xhtml+xml',
          'accept-language': 'en-US,en;q=0.9',
        },
      });
    } catch (error) {
      lastError = error;
      if ((error as Error).name === 'AbortError') throw error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  throw lastError;
}

async function fetchDocument(url: URL): Promise<PageResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PAGE_TIMEOUT);

  try {
    let current = url.toString();
    const chain: string[] = [current];

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      let res: Response;
      try {
        res = await fetchWithRetry(current, controller.signal);
      } catch (error) {
        if ((error as Error).name === 'AbortError') {
          throw new AuditError('timeout', 'The site did not respond within 9 seconds.', 504);
        }
        const cause = (error as { cause?: { message?: string } }).cause?.message;
        console.error('[audit] fetch failed', current, cause ?? (error as Error).message);
        throw new AuditError(
          'fetch-failed',
          'Could not reach that URL. It may be offline, behind a firewall, or blocking automated requests.',
          502
        );
      }

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          return await readBody(res, current, chain);
        }
        const next = new URL(location, current);
        assertPublicTarget(next);
        current = next.toString();
        chain.push(current);
        continue;
      }

      return await readBody(res, current, chain);
    }

    throw new AuditError('too-many-redirects', `More than ${MAX_REDIRECTS} redirects in a row.`);
  } finally {
    clearTimeout(timer);
  }
}

async function readBody(res: Response, finalUrl: string, chain: string[]): Promise<PageResponse> {
  const type = res.headers.get('content-type') ?? '';
  if (type && !/html|xml/i.test(type)) {
    throw new AuditError('not-html', `That URL returned ${type.split(';')[0]}, not an HTML page.`);
  }

  const declared = Number(res.headers.get('content-length') ?? '0');
  if (declared > MAX_BYTES) {
    throw new AuditError('too-large', 'That page is larger than 3 MB. Try a specific URL.');
  }

  const html = await res.text();
  if (html.length > MAX_BYTES) {
    throw new AuditError('too-large', 'That page is larger than 3 MB. Try a specific URL.');
  }

  return { html, status: res.status, finalUrl, redirects: chain, bytes: html.length };
}

async function probeLink(url: string, signal: AbortSignal): Promise<{ url: string; status: number }> {
  const attempt = async (method: 'HEAD' | 'GET'): Promise<number> => {
    const res = await fetch(url, {
      method,
      redirect: 'follow',
      signal,
      headers: { 'user-agent': UA, accept: 'text/html,*/*' },
    });
    return res.status;
  };

  try {
    let status = await attempt('HEAD');
    // 不少框架对 HEAD 直接回 405/501，退成 GET 再问一次
    if (status === 405 || status === 501) status = await attempt('GET');
    return { url, status };
  } catch {
    return { url, status: 0 };
  }
}

async function checkLinks(links: string[]): Promise<{ url: string; status: number }[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LINK_BUDGET);
  const queue = links.slice(0, MAX_LINK_CHECKS);
  const results: { url: string; status: number }[] = [];

  try {
    for (let i = 0; i < queue.length; i += LINK_CONCURRENCY) {
      const batch = queue.slice(i, i + LINK_CONCURRENCY);
      const settled = await Promise.all(
        batch.map((href) => probeLink(href, controller.signal))
      );
      results.push(...settled);
      if (controller.signal.aborted) break;
    }
  } finally {
    clearTimeout(timer);
  }

  // status 0 表示连不上，不当作死链上报——可能只是对方限流
  return results.filter((r) => r.status >= 400);
}

export async function auditPage(input: string): Promise<AuditResult> {
  const started = Date.now();
  const url = normalizeUrl(input);
  const page = await fetchDocument(url);

  const facts: PageFacts = parseHtml(page.html, page.finalUrl, page.bytes);
  const host = new URL(page.finalUrl).host;

  const internalLinks = facts.links
    .filter((link) => !link.external && link.href !== page.finalUrl)
    .map((link) => link.href);

  const deadLinks = page.status >= 400 ? [] : await checkLinks(internalLinks);

  const ctx: AuditContext = {
    requestedUrl: url.toString(),
    finalUrl: page.finalUrl,
    status: page.status,
    redirects: page.redirects,
    deadLinks,
    linksChecked: Math.min(internalLinks.length, MAX_LINK_CHECKS),
  };

  const issues = runRules(facts, ctx);
  const scored = scoreIssues(issues);

  return {
    ok: true,
    requestedUrl: url.toString(),
    finalUrl: page.finalUrl,
    host,
    status: page.status,
    redirects: page.redirects,
    fetchedAt: new Date().toISOString(),
    ms: Date.now() - started,
    bytes: page.bytes,
    score: scored.score,
    grade: scored.grade,
    counts: scored.counts,
    issues,
    summary: {
      title: facts.title,
      description: facts.metaDescription,
      h1: facts.h1,
      canonical: facts.canonical,
      images: facts.images.length,
      imagesWithoutAlt: facts.imagesWithoutAlt,
      words: facts.wordCount,
      linksFound: facts.links.length,
      linksChecked: ctx.linksChecked,
      jsonLdBlocks: facts.jsonLd.length,
    },
  };
}