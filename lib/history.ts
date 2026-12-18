/**
 * 检查历史仓储。只在服务端调用（service role key，绕过 RLS），
 * 不能被客户端组件 import。表名 moose_ 前缀，建表语句见
 * supabase/migrations/20261218010000_moose_checks.sql。
 *
 * 和 db.ts / users.ts 一样不引 @supabase/supabase-js：PostgREST 的
 * GET/POST/PATCH 足够，少一个依赖，冷启动也短。
 */
import { dbConfigured, restBase, restKey } from './db';

export const CHECKS_TABLE = 'moose_checks';
const TIMEOUT_MS = 6000;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

export type CheckRow = {
  id: string;
  email: string;
  url: string;
  host: string | null;
  score: number | null;
  grade: string | null;
  issuesCount: number;
  status: number | null;
  shareId: string | null;
  createdAt: string;
};

type Row = {
  id: string;
  user_email: string;
  url: string;
  host: string | null;
  score: number | null;
  grade: string | null;
  issues_count: number;
  status: number | null;
  share_id: string | null;
  created_at: string;
};

function mapRow(row: Row): CheckRow {
  return {
    id: row.id,
    email: row.user_email,
    url: row.url,
    host: row.host,
    score: row.score == null ? null : Number(row.score),
    grade: row.grade,
    issuesCount: Number(row.issues_count ?? 0),
    status: row.status,
    shareId: row.share_id,
    createdAt: row.created_at,
  };
}

function headers(): Record<string, string> {
  return {
    apikey: restKey(),
    authorization: `Bearer ${restKey()}`,
    'content-type': 'application/json',
  };
}

export type CheckRecord = {
  email: string;
  url: string;
  host: string;
  score: number;
  grade: string;
  issuesCount: number;
  status: number;
  shareId?: string | null;
};

export type RecordResult =
  | { ok: true; id: string }
  | { ok: false; code: 'not-configured' | 'upstream' | 'timeout' };

/** 记录一条检查历史。失败只记日志，不阻断本次检查返回。 */
export async function recordCheck(record: CheckRecord): Promise<RecordResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  const email = record.email.trim().toLowerCase();
  if (!email || !record.url) return { ok: false, code: 'upstream' };

  try {
    const res = await fetch(`${restBase()}/rest/v1/${CHECKS_TABLE}`, {
      method: 'POST',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify([
        {
          user_email: email,
          url: record.url,
          host: record.host || null,
          score: record.score,
          grade: record.grade,
          issues_count: record.issuesCount,
          status: record.status,
          share_id: record.shareId ?? null,
        },
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[history] insert rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }

    const rows = (await res.json().catch(() => [])) as Row[];
    if (rows.length === 0) return { ok: false, code: 'upstream' };
    return { ok: true, id: rows[0].id };
  } catch (error) {
    const err = error as Error;
    console.error('[history] record failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

export type ListResult =
  | { ok: true; rows: CheckRow[] }
  | { ok: false; code: 'not-configured' | 'upstream' | 'timeout' };

/** 按账户拉最近的检查历史，新的在前。 */
export async function listChecks(email: string, limit = DEFAULT_LIMIT): Promise<ListResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  const clean = email.trim().toLowerCase();
  if (!clean) return { ok: true, rows: [] };

  const take = Math.min(Math.max(1, Math.floor(limit) || DEFAULT_LIMIT), MAX_LIMIT);

  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${CHECKS_TABLE}?user_email=eq.${encodeURIComponent(clean)}` +
        `&select=*&order=created_at.desc&limit=${take}`,
      {
        headers: headers(),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      console.error('[history] fetch rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    const rows = (await res.json().catch(() => [])) as Row[];
    return { ok: true, rows: Array.isArray(rows) ? rows.map(mapRow) : [] };
  } catch (error) {
    const err = error as Error;
    console.error('[history] list failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}
