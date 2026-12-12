/**
 * 邮箱落库。只在服务端调用：用的是 service role key，会绕过 RLS，
 * 所以这个文件里的任何东西都不能被 import 进客户端组件。
 *
 * 表名统一 moose_ 前缀，建表语句见 supabase/migrations/*.sql。
 * 不引 @supabase/supabase-js —— 这里只需要一个 PostgREST 插入，
 * 一个依赖能省掉就省掉，冷启动也短一些。
 */
import { createHash } from 'node:crypto';

export const TABLE = 'moose_subscribers';

const TIMEOUT_MS = 6000;

export function restBase(): string {
  return (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
}

export function restKey(): string {
  // SUPABASE_SERVICE_KEY 是 Supabase 文档和多数模板里的叫法，两个都认，
  // 免得因为一个变量名的差异，接口在生产上悄悄退化成 503。
  return (process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_KEY ?? '').trim();
}

export function dbConfigured(): boolean {
  return restBase() !== '' && restKey() !== '';
}

/** IP 不落原文：sha256(salt:ip) 取前 32 位。没配 salt 就干脆不存。 */
export function hashIp(ip: string): string {
  const salt = (process.env.SUBSCRIBE_IP_SALT ?? '').trim();
  if (!salt || !ip || ip === 'unknown') return '';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32);
}

export type SubscriberRow = {
  email: string;
  context: string;
  checkedUrl: string;
  ipHash: string;
};

export type InsertResult =
  | { ok: true; isNew: boolean }
  | { ok: false; code: 'not-configured' | 'upstream' | 'timeout'; status?: number };

/**
 * 插入一个邮箱，重复时静默忽略。
 * isNew 来自 PostgREST 的 return=representation：插进去了返回一行，
 * 被 ignore-duplicates 挡掉返回空数组。于是「新增邮箱数」天然准确，
 * 不需要再查一次。
 */
export async function insertSubscriber(row: SubscriberRow): Promise<InsertResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  // on_conflict=email 对应 moose_subscribers_email_key 这条唯一约束
  const url = `${restBase()}/rest/v1/${TABLE}?on_conflict=email`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: restKey(),
        authorization: `Bearer ${restKey()}`,
        'content-type': 'application/json',
        prefer: 'resolution=ignore-duplicates,return=representation',
      },
      body: JSON.stringify([
        {
          email: row.email,
          context: row.context,
          checked_url: row.checkedUrl || null,
          ip_hash: row.ipHash || null,
        },
      ]),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[db] insert rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream', status: res.status };
    }

    const rows = (await res.json().catch(() => [])) as unknown;
    const inserted = Array.isArray(rows) ? rows.length : 0;
    return { ok: true, isNew: inserted > 0 };
  } catch (error) {
    const err = error as Error;
    console.error('[db] insert failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }
}