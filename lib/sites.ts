/**
 * Pro 站点与爬取历史仓储。只在服务端调用（service role key，绕过 RLS），
 * 不能被客户端组件 import。表名 moose_ 前缀，建表语句见
 * supabase/migrations/20261218020000_moose_pro.sql。
 *
 * 和 db.ts / users.ts 一样不引 @supabase/supabase-js：PostgREST 的
 * GET/POST/PATCH 足够，少一个依赖，冷启动也短。
 */
import { dbConfigured, restBase, restKey } from './db';

export const SITES_TABLE = 'moose_sites';
export const CRAWS_TABLE = 'moose_crawls';
export const PAGES_TABLE = 'moose_crawl_pages';
const TIMEOUT_MS = 6000;

export type IssueBrief = { id: string; label: string; severity: string; detail: string };

export type SiteRow = {
  id: string;
  email: string;
  host: string;
  url: string;
  plan: string;
  schedule: string;
  lastCrawledAt: string | null;
  createdAt: string;
  lastCrawl: CrawlRow | null;
};

export type CrawlRow = {
  id: string;
  email: string;
  siteId: string | null;
  host: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'done' | 'failed';
  pageCount: number;
  averageScore: number | null;
  grade: string | null;
  summary: Record<string, unknown> | null;
  trigger: string;
};

export type CrawlPageRow = {
  id: string;
  crawlId: string;
  url: string;
  status: number;
  score: number;
  grade: string;
  issuesCount: number;
  high: number;
  medium: number;
  low: number;
  issues: IssueBrief[];
  worst: string[];
  ms: number;
  error: string | null;
};

type SiteDb = {
  id: string;
  user_email: string;
  host: string;
  url: string;
  plan: string;
  schedule: string;
  last_crawled_at: string | null;
  created_at: string;
};

type CrawlDb = {
  id: string;
  user_email: string;
  site_id: string | null;
  host: string;
  started_at: string;
  finished_at: string | null;
  status: 'running' | 'done' | 'failed';
  page_count: number;
  average_score: number | null;
  grade: string | null;
  summary: Record<string, unknown> | null;
  trigger: string;
};

type PageDb = {
  id: string;
  crawl_id: string;
  url: string;
  status: number;
  score: number;
  grade: string;
  issues_count: number;
  high: number;
  medium: number;
  low: number;
  issues: IssueBrief[] | null;
  worst: string[] | null;
  ms: number;
  error: string | null;
};

function headers(): Record<string, string> {
  return {
    apikey: restKey(),
    authorization: `Bearer ${restKey()}`,
    'content-type': 'application/json',
  };
}

function mapCrawl(row: CrawlDb): CrawlRow {
  return {
    id: row.id,
    email: row.user_email,
    siteId: row.site_id,
    host: row.host,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    status: row.status,
    pageCount: Number(row.page_count ?? 0),
    averageScore: row.average_score == null ? null : Number(row.average_score),
    grade: row.grade,
    summary: row.summary,
    trigger: row.trigger,
  };
}

function mapPage(row: PageDb): CrawlPageRow {
  return {
    id: row.id,
    crawlId: row.crawl_id,
    url: row.url,
    status: Number(row.status ?? 0),
    score: Number(row.score ?? 0),
    grade: row.grade ?? '',
    issuesCount: Number(row.issues_count ?? 0),
    high: Number(row.high ?? 0),
    medium: Number(row.medium ?? 0),
    low: Number(row.low ?? 0),
    issues: row.issues ?? [],
    worst: row.worst ?? [],
    ms: Number(row.ms ?? 0),
    error: row.error,
  };
}

export type OpResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; code: 'not-configured' | 'duplicate' | 'upstream' | 'timeout' };

// --------------------------------------------------------------------------- sites

export async function addSite(
  email: string,
  input: { url: string; host: string; plan: string; schedule: string }
): Promise<OpResult<SiteRow>> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  try {
    const res = await fetch(`${restBase()}/rest/v1/${SITES_TABLE}`, {
      method: 'POST',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify([
        {
          user_email: email.trim().toLowerCase(),
          host: input.host,
          url: input.url,
          plan: input.plan,
          schedule: input.schedule,
        },
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (res.status === 409) return { ok: false, code: 'duplicate' };
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[sites] add rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }

    const rows = (await res.json().catch(() => [])) as SiteDb[];
    if (rows.length === 0) return { ok: false, code: 'upstream' };
    return { ok: true, data: mapSite(rows[0], null) };
  } catch (error) {
    const err = error as Error;
    console.error('[sites] add failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

function mapSite(row: SiteDb, lastCrawl: CrawlRow | null): SiteRow {
  return {
    id: row.id,
    email: row.user_email,
    host: row.host,
    url: row.url,
    plan: row.plan,
    schedule: row.schedule,
    lastCrawledAt: row.last_crawled_at,
    createdAt: row.created_at,
    lastCrawl,
  };
}

export async function listSites(email: string): Promise<OpResult<SiteRow[]>> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  const clean = email.trim().toLowerCase();

  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${SITES_TABLE}?user_email=eq.${encodeURIComponent(clean)}&select=*&order=created_at.desc`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) {
      console.error('[sites] list rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    const sites = ((await res.json().catch(() => [])) as SiteDb[]).map((row) => mapSite(row, null));
    if (sites.length === 0) return { ok: true, data: [] };

    // 一次拉出这些站点最近的爬取，避免每个站点各查一次。
    const ids = sites.map((site) => site.id);
    const inList = ids.map((id) => encodeURIComponent(id)).join(',');
    const crawlsRes = await fetch(
      `${restBase()}/rest/v1/${CRAWS_TABLE}?site_id=in.(${inList})&select=*&order=started_at.desc`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    let latestBySite = new Map<string, CrawlRow>();
    if (crawlsRes.ok) {
      const crawls = (await crawlsRes.json().catch(() => [])) as CrawlDb[];
      for (const crawl of crawls) {
        if (crawl.site_id && !latestBySite.has(crawl.site_id)) {
          latestBySite.set(crawl.site_id, mapCrawl(crawl));
        }
      }
    }

    return {
      ok: true,
      data: sites.map((site) => ({ ...site, lastCrawl: latestBySite.get(site.id) ?? null })),
    };
  } catch (error) {
    const err = error as Error;
    console.error('[sites] list failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

/** cron 用：列出所有站点，不按账户过滤。 */
export async function listAllSites(): Promise<SiteRow[]> {
  if (!dbConfigured()) return [];
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${SITES_TABLE}?select=*&order=created_at.desc`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) return [];
    const rows = (await res.json().catch(() => [])) as SiteDb[];
    return rows.map((row) => mapSite(row, null));
  } catch (error) {
    console.error('[sites] list all failed', (error as Error).message);
    return [];
  }
}

export async function removeSite(email: string, host: string): Promise<OpResult<null>> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${SITES_TABLE}?user_email=eq.${encodeURIComponent(email.trim().toLowerCase())}&host=eq.${encodeURIComponent(host)}`,
      { method: 'DELETE', headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) {
      console.error('[sites] remove rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    return { ok: true, data: null };
  } catch (error) {
    const err = error as Error;
    console.error('[sites] remove failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

// -------------------------------------------------------------------------- crawls

export async function touchSiteLastCrawled(siteId: string): Promise<void> {
  if (!dbConfigured()) return;
  try {
    await fetch(`${restBase()}/rest/v1/${SITES_TABLE}?id=eq.${encodeURIComponent(siteId)}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ last_crawled_at: new Date().toISOString() }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    console.error('[sites] touch failed', (err as Error).message);
  }
}

export async function createCrawl(input: {
  email: string;
  siteId: string | null;
  host: string;
  trigger: string;
}): Promise<OpResult<CrawlRow>> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  try {
    const res = await fetch(`${restBase()}/rest/v1/${CRAWS_TABLE}`, {
      method: 'POST',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify([
        {
          user_email: input.email.trim().toLowerCase(),
          site_id: input.siteId,
          host: input.host,
          trigger: input.trigger,
          status: 'running',
        },
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[crawls] create rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }
    const rows = (await res.json().catch(() => [])) as CrawlDb[];
    if (rows.length === 0) return { ok: false, code: 'upstream' };
    return { ok: true, data: mapCrawl(rows[0]) };
  } catch (error) {
    const err = error as Error;
    console.error('[crawls] create failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

export async function addCrawlPages(
  crawlId: string,
  pages: CrawlPageRow[]
): Promise<OpResult<null>> {
  if (!dbConfigured() || pages.length === 0) return { ok: false, code: 'not-configured' };
  try {
    const rows = pages.map((page) => ({
      crawl_id: crawlId,
      url: page.url,
      status: page.status,
      score: page.score,
      grade: page.grade,
      issues_count: page.issuesCount,
      high: page.high,
      medium: page.medium,
      low: page.low,
      issues: page.issues,
      worst: page.worst,
      ms: page.ms,
      error: page.error,
    }));
    const res = await fetch(`${restBase()}/rest/v1/${PAGES_TABLE}`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(rows),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[crawls] pages rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }
    return { ok: true, data: null };
  } catch (error) {
    const err = error as Error;
    console.error('[crawls] pages failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

export async function finishCrawl(
  crawlId: string,
  summary: {
    pageCount: number;
    averageScore: number;
    grade: string;
    summary: Record<string, unknown>;
  }
): Promise<OpResult<null>> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${CRAWS_TABLE}?id=eq.${encodeURIComponent(crawlId)}`,
      {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify({
          status: 'done',
          finished_at: new Date().toISOString(),
          page_count: summary.pageCount,
          average_score: summary.averageScore,
          grade: summary.grade,
          summary: summary.summary,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      console.error('[crawls] finish rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    return { ok: true, data: null };
  } catch (error) {
    const err = error as Error;
    console.error('[crawls] finish failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

export async function failCrawl(crawlId: string, error: string): Promise<void> {
  if (!dbConfigured()) return;
  try {
    await fetch(`${restBase()}/rest/v1/${CRAWS_TABLE}?id=eq.${encodeURIComponent(crawlId)}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({
        status: 'failed',
        finished_at: new Date().toISOString(),
        summary: { error: error.slice(0, 200) },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    console.error('[crawls] fail marker failed', (err as Error).message);
  }
}

export async function listCrawls(
  email: string,
  opts: { siteId?: string; limit?: number } = {}
): Promise<OpResult<CrawlRow[]>> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  const limit = Math.min(Math.max(1, opts.limit ?? 20), 50);
  let url = `${restBase()}/rest/v1/${CRAWS_TABLE}?user_email=eq.${encodeURIComponent(email.trim().toLowerCase())}&select=*&order=started_at.desc&limit=${limit}`;
  if (opts.siteId) url += `&site_id=eq.${encodeURIComponent(opts.siteId)}`;

  try {
    const res = await fetch(url, { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) {
      console.error('[crawls] list rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    const rows = (await res.json().catch(() => [])) as CrawlDb[];
    return { ok: true, data: rows.map(mapCrawl) };
  } catch (error) {
    const err = error as Error;
    console.error('[crawls] list failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

export async function getCrawl(crawlId: string): Promise<CrawlRow | null> {
  if (!dbConfigured()) return null;
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${CRAWS_TABLE}?id=eq.${encodeURIComponent(crawlId)}&select=*&limit=1`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as CrawlDb[];
    return rows.length ? mapCrawl(rows[0]) : null;
  } catch (error) {
    console.error('[crawls] get failed', (error as Error).message);
    return null;
  }
}

export async function listCrawlPages(crawlId: string): Promise<CrawlPageRow[]> {
  if (!dbConfigured()) return [];
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${PAGES_TABLE}?crawl_id=eq.${encodeURIComponent(crawlId)}&select=*&order=score.asc`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) return [];
    const rows = (await res.json().catch(() => [])) as PageDb[];
    return rows.map(mapPage);
  } catch (error) {
    console.error('[crawls] pages get failed', (error as Error).message);
    return [];
  }
}

/** 取某站点在 given crawl 之前的最近一次爬做对比。 */
export async function previousCrawl(siteId: string, beforeStartedAt: string): Promise<CrawlRow | null> {
  if (!dbConfigured()) return null;
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${CRAWS_TABLE}?site_id=eq.${encodeURIComponent(siteId)}&started_at=lt.${encodeURIComponent(beforeStartedAt)}&select=*&order=started_at.desc&limit=1`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as CrawlDb[];
    return rows.length ? mapCrawl(rows[0]) : null;
  } catch (error) {
    console.error('[crawls] previous failed', (error as Error).message);
    return null;
  }
}
