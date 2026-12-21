/**
 * 用户账户仓储。只在服务端调用（service role key，绕过 RLS），
 * 不能被客户端组件 import。表名 moose_ 前缀，建表语句见
 * supabase/migrations/20261218000000_moose_users.sql。
 *
 * 和 db.ts 一样不引 @supabase/supabase-js：PostgREST 的 GET/POST/PATCH
 * 足够，少一个依赖，冷启动也短。
 */
import { dbConfigured, restBase, restKey } from './db';
import { verifyPassword } from './password';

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
  isAdmin: boolean;
};

type Row = {
  id: string;
  email: string;
  credits: number;
  plan: string;
  password_hash: string | null;
  created_at: string;
  last_login_at: string | null;
  email_confirmed_at: string | null;
  is_admin?: boolean | null;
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
    // 老库还没执行 20261221000000_moose_admin.sql 时该列不存在，
    // select=* 里就没有这个键，按 false 处理，不会抛错。
    isAdmin: row.is_admin === true,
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
  const row = await findRow(email);
  return row ? mapRow(row) : null;
}

async function findRow(email: string): Promise<Row | null> {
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
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  } catch (error) {
    console.error('[users] fetch failed', (error as Error).message);
    return null;
  }
}

export type CreateResult =
  | { ok: true; user: UserRow }
  | { ok: false; code: 'not-configured' | 'duplicate' | 'upstream' | 'timeout' };

/** 注册：插入一行待确认账户，密码以 scrypt 哈希传入。重复邮箱返回 duplicate。 */
export async function createPendingAccount(email: string, passwordHash: string): Promise<CreateResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  try {
    const res = await fetch(`${restBase()}/rest/v1/${USERS_TABLE}`, {
      method: 'POST',
      headers: { ...headers(), prefer: 'return=representation' },
      body: JSON.stringify([
        // email_confirmed_at 留空：确认链接点过之后才写时间戳。
        // last_login_at 也留空，首次登录时由 authenticate 刷新。
        { email, password_hash: passwordHash, email_confirmed_at: null, last_login_at: null },
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (res.status === 409) return { ok: false, code: 'duplicate' };
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[users] insert rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }

    const rows = (await res.json().catch(() => [])) as Row[];
    if (rows.length === 0) return { ok: false, code: 'upstream' };
    return { ok: true, user: mapRow(rows[0]) };
  } catch (error) {
    const err = error as Error;
    console.error('[users] create failed', err.name, err.message);
    return { ok: false, code: 'upstream' };
  }
}

/** 点确认链接后回写 email_confirmed_at；已经确认过的行不重复刷时间戳。 */
export async function confirmEmail(
  email: string
): Promise<{ ok: true } | { ok: false; code: 'not-configured' | 'upstream' | 'timeout' }> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  const clean = email.trim().toLowerCase();
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${USERS_TABLE}?email=eq.${encodeURIComponent(clean)}&email_confirmed_at=is.null`,
      {
        method: 'PATCH',
        headers: { ...headers(), prefer: 'return=representation' },
        body: JSON.stringify({ email_confirmed_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      console.error('[users] confirm rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    return { ok: true };
  } catch (error) {
    const err = error as Error;
    console.error('[users] confirm failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}

export type AuthResult =
  | { ok: true; user: UserRow }
  | { ok: false; code: 'not-configured' | 'invalid' | 'upstream' | 'timeout' };

/** 登录：取行 → 校验哈希 → 刷新 last_login_at。找不到用户或哈希不符都回同一个 invalid。 */
export async function authenticate(email: string, password: string): Promise<AuthResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  const row = await findRow(email);
  if (!row || !row.password_hash) return { ok: false, code: 'invalid' };

  let valid = false;
  try {
    valid = await verifyPassword(password, row.password_hash);
  } catch (error) {
    console.error('[users] verify failed', (error as Error).message);
    return { ok: false, code: 'upstream' };
  }
  if (!valid) return { ok: false, code: 'invalid' };

  const now = new Date().toISOString();
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${USERS_TABLE}?email=eq.${encodeURIComponent(email)}&select=*`,
      {
        method: 'PATCH',
        headers: { ...headers(), prefer: 'return=representation' },
        body: JSON.stringify({ last_login_at: now }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      console.error('[users] patch rejected', res.status);
      return { ok: true, user: mapRow(row) };
    }
    const rows = (await res.json().catch(() => [])) as Row[];
    return { ok: true, user: rows.length > 0 ? mapRow(rows[0]) : { ...mapRow(row), lastLoginAt: now } };
  } catch (error) {
    const err = error as Error;
    console.error('[users] login failed', err.name, err.message);
    return { ok: false, code: 'upstream' };
  }
}

export type SpendResult =
  | { ok: true; credits: number }
  | { ok: false; code: 'not-configured' | 'insufficient' | 'upstream' | 'timeout' };

/**
 * 扣减积分。读一次余额、判够不够、再写回差值；单账户串行使用，
 * 竞态窗口在这里不放大（站点爬取是手动一次 + cron 每日一次）。
 * 余额不足不扣费；扣费后本次爬取即使失败也不退款——成本口径写在定价页。
 */
export async function spendCredits(email: string, amount: number): Promise<SpendResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };
  if (amount <= 0) return { ok: true, credits: 0 };

  const clean = email.trim().toLowerCase();
  const existing = await findUserByEmail(clean);
  if (!existing) return { ok: false, code: 'upstream' };
  if (existing.credits < amount) return { ok: false, code: 'insufficient' };

  const next = existing.credits - amount;
  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${USERS_TABLE}?email=eq.${encodeURIComponent(clean)}`,
      {
        method: 'PATCH',
        headers: { ...headers(), prefer: 'return=representation' },
        body: JSON.stringify({ credits: next }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[users] spend rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    }
    return { ok: true, credits: next };
  } catch (error) {
    const err = error as Error;
    console.error('[users] spend failed', err.name, err.message);
    return { ok: false, code: 'upstream' };
  }
}
