/**
 * /admin 的数据访问层。只在服务端调用（service role key，绕过 RLS），
 * 不能被客户端组件 import —— 客户端拿到的只有 lib/admin-stats.ts 的纯函数。
 *
 * 权限：requireAdmin() 是唯一入口，先验会话，再回库看 is_admin（或
 * ADMIN_EMAILS 兜底）。前端藏按钮不算权限，每个请求都会重新判一次。
 */
import { dbConfigured, restBase, restKey } from './db';
import { findUserByEmail, USERS_TABLE, type UserRow } from './users';
import { getSession } from './session';
import { CHECKS_TABLE } from './history';
import { SITES_TABLE, CRAWS_TABLE } from './sites';
import { limitsFor, normalizePlan, type PlanId } from './limits';
import {
  averageScore,
  bucketByDay,
  isAdminAccount,
  summarizeHosts,
  summarizePlans,
  type DayBucket,
  type HostSummary,
} from './admin-stats';

const TIMEOUT_MS = 8000;
const DAY_MS = 24 * 60 * 60 * 1000;

function headers(): Record<string, string> {
  return {
    apikey: restKey(),
    authorization: `Bearer ${restKey()}`,
    'content-type': 'application/json',
  };
}

/** 只取总数，不搬数据：HEAD + count=exact，从 content-range 里读分母。 */
async function countRows(table: string, query = ''): Promise<number> {
  if (!dbConfigured()) return 0;
  const url = `${restBase()}/rest/v1/${table}?select=*${query ? `&${query}` : ''}`;
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      headers: { ...headers(), prefer: 'count=exact', range: '0-0' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) return 0;
    const total = (res.headers.get('content-range') ?? '').split('/').pop() ?? '';
    const n = Number(total);
    return Number.isFinite(n) ? n : 0;
  } catch (error) {
    console.error('[admin] count failed', table, (error as Error).message);
    return 0;
  }
}

async function selectRows<T>(table: string, query: string): Promise<T[]> {
  if (!dbConfigured()) return [];
  try {
    const res = await fetch(`${restBase()}/rest/v1/${table}?${query}`, {
      headers: headers(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!res.ok) {
      console.error('[admin] select rejected', table, res.status);
      return [];
    }
    const rows = (await res.json().catch(() => [])) as unknown;
    return Array.isArray(rows) ? (rows as T[]) : [];
  } catch (error) {
    console.error('[admin] select failed', table, (error as Error).message);
    return [];
  }
}

export type AdminGuard = { ok: true; user: UserRow } | { ok: false; code: 'unauthorized' | 'forbidden' };

/** 页面和 API 共用的准入判断。 */
export async function requireAdmin(): Promise<AdminGuard> {
  const session = await getSession();
  if (!session) return { ok: false, code: 'unauthorized' };
  if (!isAdminAccount(session.user, process.env.ADMIN_EMAILS ?? '')) {
    return { ok: false, code: 'forbidden' };
  }
  return { ok: true, user: session.user };
}

export type AdminStats = {
  users: {
    total: number;
    confirmed: number;
    pending: number;
    new7: number;
    new30: number;
    byPlan: Record<string, number>;
    credits: number;
  };
  checks: { total: number; last24: number; last7: number; avgScore: number | null };
  crawls: { total: number; last7: number; failed7: number; pages: number };
  sites: number;
  shares: number;
  subscribers: number;
  signups: DayBucket[];
  checksByDay: DayBucket[];
  topHosts: HostSummary[];
};

type UserStatRow = { email: string; plan: string | null; credits: number | null; created_at: string };
type CheckStatRow = { host: string | null; score: number | null; created_at: string };
type CrawlStatRow = { page_count: number | null };

/** 概览页的全部数字。一次并行发出去，避免串行等 Supabase。 */
export async function adminStats(): Promise<AdminStats> {
  const now = new Date();
  const since24 = new Date(now.getTime() - DAY_MS).toISOString();
  const since7 = new Date(now.getTime() - 7 * DAY_MS).toISOString();
  const since30 = new Date(now.getTime() - 30 * DAY_MS).toISOString();

  const [
    totalUsers,
    pendingUsers,
    new7Users,
    new30Users,
    totalChecks,
    checks24,
    checks7,
    totalCrawls,
    crawls7,
    failed7,
    sites,
    shares,
    subscribers,
    userRows,
    checkRows,
    crawlRows,
  ] = await Promise.all([
    countRows(USERS_TABLE),
    countRows(USERS_TABLE, 'email_confirmed_at=is.null'),
    countRows(USERS_TABLE, `created_at=gte.${encodeURIComponent(since7)}`),
    countRows(USERS_TABLE, `created_at=gte.${encodeURIComponent(since30)}`),
    countRows(CHECKS_TABLE),
    countRows(CHECKS_TABLE, `created_at=gte.${encodeURIComponent(since24)}`),
    countRows(CHECKS_TABLE, `created_at=gte.${encodeURIComponent(since7)}`),
    countRows(CRAWS_TABLE),
    countRows(CRAWS_TABLE, `started_at=gte.${encodeURIComponent(since7)}`),
    countRows(CRAWS_TABLE, `started_at=gte.${encodeURIComponent(since7)}&status=eq.failed`),
    countRows(SITES_TABLE),
    countRows('moose_shares'),
    countRows('moose_subscribers'),
    selectRows<UserStatRow>(USERS_TABLE, 'select=email,plan,credits,created_at&order=created_at.desc&limit=1000'),
    selectRows<CheckStatRow>(CHECKS_TABLE, 'select=host,score,created_at&order=created_at.desc&limit=1000'),
    selectRows<CrawlStatRow>(CRAWS_TABLE, 'select=page_count&limit=1000'),
  ]);

  const credits = userRows.reduce((sum, row) => sum + Number(row.credits ?? 0), 0);
  const pages = crawlRows.reduce((sum, row) => sum + Number(row.page_count ?? 0), 0);

  return {
    users: {
      total: totalUsers,
      confirmed: Math.max(0, totalUsers - pendingUsers),
      pending: pendingUsers,
      new7: new7Users,
      new30: new30Users,
      byPlan: summarizePlans(userRows),
      credits,
    },
    checks: {
      total: totalChecks,
      last24: checks24,
      last7: checks7,
      avgScore: averageScore(checkRows),
    },
    crawls: { total: totalCrawls, last7: crawls7, failed7, pages },
    sites,
    shares,
    subscribers,
    signups: bucketByDay(userRows.map((row) => row.created_at), 14, now),
    checksByDay: bucketByDay(checkRows.map((row) => row.created_at), 14, now),
    topHosts: summarizeHosts(checkRows, 5),
  };
}

export type AdminUser = {
  email: string;
  plan: string;
  credits: number;
  isAdmin: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  confirmedAt: string | null;
  checks: number;
  sites: number;
  lastCheckAt: string | null;
  avgScore: number | null;
};

type AdminUserDb = {
  email: string;
  plan: string | null;
  credits: number | null;
  is_admin?: boolean | null;
  created_at: string;
  last_login_at: string | null;
  email_confirmed_at: string | null;
};

type SiteDb = { user_email: string };
type CheckDb = { user_email: string; score: number | null; created_at: string };

export type ListUsersResult =
  | { ok: true; users: AdminUser[]; total: number }
  | { ok: false; code: 'not-configured' | 'upstream' };

/**
 * 用户列表：一页 N 个，附带每个账户的检查数 / 站点数 / 最近一次检查。
 * 计数来自「这些邮箱最近 2000 条检查」的聚合，所以是「近期活动」口径；
 * 数据量真涨起来之后要把这里换成 SQL 视图，注释先留在这。
 */
export async function listAdminUsers(options: { search?: string; limit?: number } = {}): Promise<ListUsersResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  const limit = Math.min(Math.max(1, Math.floor(options.limit ?? 25)), 100);
  const search = (options.search ?? '').trim().toLowerCase();
  // PostgREST 的 ilike 用 * 当通配符；把用户的 % 和 * 都清掉，避免变成全表扫描的模糊匹配。
  const needle = search.replace(/[%*]/g, '');
  const filter = needle ? `&email=ilike.*${encodeURIComponent(needle)}*` : '';

  const [rows, total] = await Promise.all([
    selectRows<AdminUserDb>(
      USERS_TABLE,
      `select=*&order=created_at.desc&limit=${limit}${filter}`
    ),
    countRows(USERS_TABLE, needle ? `email=ilike.*${encodeURIComponent(needle)}*` : ''),
  ]);

  const emails = rows.map((row) => row.email);
  const inList = emails.length > 0 ? `user_email=in.(${emails.map((email) => `"${email}"`).join(',')})` : '';

  const [checks, sites] = emails.length
    ? await Promise.all([
        selectRows<CheckDb>(
          CHECKS_TABLE,
          `select=user_email,score,created_at&order=created_at.desc&limit=2000&${inList}`
        ),
        selectRows<SiteDb>(SITES_TABLE, `select=user_email&${inList}`),
      ])
    : [[], []];

  const byEmail = new Map<string, { checks: number; sum: number; scored: number; last: string | null }>();
  for (const row of checks) {
    const key = row.user_email.toLowerCase();
    const entry = byEmail.get(key) ?? { checks: 0, sum: 0, scored: 0, last: null };
    entry.checks += 1;
    if (!entry.last || row.created_at > entry.last) entry.last = row.created_at;
    if (typeof row.score === 'number' && Number.isFinite(row.score)) {
      entry.sum += row.score;
      entry.scored += 1;
    }
    byEmail.set(key, entry);
  }

  const siteCount = new Map<string, number>();
  for (const row of sites) {
    const key = row.user_email.toLowerCase();
    siteCount.set(key, (siteCount.get(key) ?? 0) + 1);
  }

  return {
    ok: true,
    total,
    users: rows.map((row) => {
      const stats = byEmail.get(row.email.toLowerCase());
      return {
        email: row.email,
        plan: normalizePlan(row.plan),
        credits: Number(row.credits ?? 0),
        isAdmin: row.is_admin === true,
        createdAt: row.created_at,
        lastLoginAt: row.last_login_at,
        confirmedAt: row.email_confirmed_at,
        checks: stats?.checks ?? 0,
        sites: siteCount.get(row.email.toLowerCase()) ?? 0,
        lastCheckAt: stats?.last ?? null,
        avgScore: stats && stats.scored > 0 ? Math.round(stats.sum / stats.scored) : null,
      };
    }),
  };
}

export type AdminPatch = {
  plan?: string;
  credits?: number;
  addCredits?: number;
  confirm?: boolean;
  admin?: boolean;
};

export type PatchResult =
  | { ok: true; user: UserRow }
  | { ok: false; code: 'not-configured' | 'not-found' | 'invalid' | 'upstream' | 'timeout'; error?: string };

/**
 * 改一个账户：套餐、积分（绝对值或增减）、邮箱确认状态、管理员标记。
 * 改套餐时同步该账户已监控站点的 plan/schedule，否则定时任务还会按旧档位跑。
 */
export async function updateAdminUser(email: string, patch: AdminPatch): Promise<PatchResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  const clean = email.trim().toLowerCase();
  const existing = await findUserByEmail(clean);
  if (!existing) return { ok: false, code: 'not-found' };

  const body: Record<string, unknown> = {};

  if (patch.plan !== undefined) {
    if (!['free', 'solo', 'agency'].includes(patch.plan)) {
      return { ok: false, code: 'invalid', error: 'Unknown plan.' };
    }
    body.plan = patch.plan;
  }

  if (patch.credits !== undefined) {
    if (!Number.isFinite(patch.credits) || patch.credits < 0) {
      return { ok: false, code: 'invalid', error: 'Credits must be zero or more.' };
    }
    body.credits = Math.floor(patch.credits);
  }

  if (patch.addCredits !== undefined) {
    if (!Number.isFinite(patch.addCredits)) {
      return { ok: false, code: 'invalid', error: 'Credit delta must be a number.' };
    }
    const next = Math.floor(existing.credits + patch.addCredits);
    if (next < 0) return { ok: false, code: 'invalid', error: 'Credits cannot go below zero.' };
    body.credits = next;
  }

  if (patch.confirm !== undefined) {
    body.email_confirmed_at = patch.confirm ? existing.emailConfirmedAt ?? new Date().toISOString() : null;
  }

  if (patch.admin !== undefined) {
    body.is_admin = patch.admin;
  }

  if (Object.keys(body).length === 0) {
    return { ok: false, code: 'invalid', error: 'Nothing to change.' };
  }

  try {
    const res = await fetch(`${restBase()}/rest/v1/${USERS_TABLE}?email=eq.${encodeURIComponent(clean)}`, {
      method: 'PATCH',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[admin] patch rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }

    const rows = (await res.json().catch(() => [])) as Array<Record<string, unknown>>;
    if (rows.length === 0) return { ok: false, code: 'not-found' };

    if (body.plan !== undefined) {
      const plan = body.plan as PlanId;
      const limits = limitsFor(plan);
      await fetch(`${restBase()}/rest/v1/${SITES_TABLE}?user_email=eq.${encodeURIComponent(clean)}`, {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify({ plan, schedule: limits.schedule }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }).catch((error) => {
        // 站点没同步成功不影响账户本身，下一次改站点或爬取会回到正确档位。
        console.error('[admin] site plan sync failed', (error as Error).message);
      });
    }

    return { ok: true, user: await findUserByEmail(clean) ?? existing };
  } catch (error) {
    const err = error as Error;
    console.error('[admin] patch failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}