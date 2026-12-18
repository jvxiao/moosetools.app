/**
 * 用户账户仓储。只在服务端调用（service role key，绕过 RLS），
 * 不能被客户端组件 import。表名 moose_ 前缀，建表语句见
 * supabase/migrations/20261218000000_moose_users.sql。
 *
 * 和 db.ts 一样不引 @supabase/supabase-js：PostgREST 的 GET/POST/PATCH
 * 足够，少一个依赖，冷启动也短。
 */
import { dbConfigured, restBase, restKey } from './db';

export const USERS_TABLE = 'moose_users';
const TIMEOUT_MS = 6000;

export type UserRow = {
  id: string;
  email: string;
  credits: number;
  plan: string;
  createdAt: string;
  lastLoginAt: string | null;
  emailConfirmedAt: string | null;
};

type Row = {
  id: string;
  email: string;
  credits: number;
  plan: string;
  created_at: string;
  last_login_at: string | null;
  email_confirmed_at: string | null;
};

function mapRow(row: Row): UserRow {
  return {
    id: row.id,
    email: row.email,
    credits: Number(row.credits ?? 0),
    plan: row.plan ?? 'free',
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
    emailConfirmedAt: row.email_confirmed_at,
  };
}

function headers(): Record<string, string> {
  return {
    apikey: restKey(),
    authorization: `Bearer ${restKey()}`,
    'content-type': 'application/json',
  };
}

export async function findUserByEmail(email: string): Promise<UserRow | null> {
  if (!dbConfigured()) return null;
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${USERS_TABLE}?email=eq.${encodeURIComponent(email)}&select=*&limit=1`,
      { headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
    );
    if (!res.ok) {
      console.error('[users] fetch rejected', res.status);
      return null;
    }
    const rows = (await res.json().catch(() => [])) as Row[];
    return Array.isArray(rows) && rows.length > 0 ? mapRow(rows[0]) : null;
  } catch (error) {
    console.error('[users] fetch failed', (error as Error).message);
    return null;
  }
}

export type LoginResult =
  | { ok: true; user: UserRow; isNew: boolean }
  | { ok: false; code: 'not-configured' | 'upstream' | 'timeout' };

/**
 * 登录落地：已存在就刷新 last_login_at；不存在就插入一行，
 * 积分由表默认值给 25。并发首登撞上唯一约束时退回 PATCH 一次。
 */
export async function recordLogin(email: string): Promise<LoginResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  const now = new Date().toISOString();
  const base = `${restBase()}/rest/v1/${USERS_TABLE}`;

  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      const res = await fetch(
        `${base}?email=eq.${encodeURIComponent(email)}&select=*`,
        {
          method: 'PATCH',
          headers: { ...headers(), prefer: 'return=representation' },
          body: JSON.stringify({ last_login_at: now }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        }
      );
      if (!res.ok) {
        console.error('[users] patch rejected', res.status);
        return { ok: false, code: 'upstream' };
      }
      const rows = (await res.json().catch(() => [])) as Row[];
      return {
        ok: true,
        user: rows.length > 0 ? mapRow(rows[0]) : { ...existing, lastLoginAt: now },
        isNew: false,
      };
    }

    const insert = await fetch(base, {
      method: 'POST',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify([
        { email, email_confirmed_at: now, last_login_at: now },
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (insert.status === 409) {
      // 并发首登：另一请求已经插进去了，按已存在处理。
      const retried = await findUserByEmail(email);
      if (retried) return { ok: true, user: retried, isNew: false };
      return { ok: false, code: 'upstream' };
    }
    if (!insert.ok) {
      const detail = await insert.text().catch(() => '');
      console.error('[users] insert rejected', insert.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }

    const rows = (await insert.json().catch(() => [])) as Row[];
    if (rows.length === 0) return { ok: false, code: 'upstream' };
    return { ok: true, user: mapRow(rows[0]), isNew: true };
  } catch (error) {
    const err = error as Error;
    console.error('[users] login failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}
