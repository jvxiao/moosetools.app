/**
 * 两道闸的限流。
 *
 * 第一道在进程内：同一台实例上连点二十下，第二次就该被拦住，没必要为它跑一次数据库。
 * 第二道在 Postgres（moose_rate_hit，见 supabase/migrations）：Vercel 的并发请求会落到
 * 不同实例，进程内计数在那里等于没有，配额只有放到一个共享的地方才算数。
 *
 * /api/check 与 /api/inspect/* 共用 `check` 这一个桶：对用户来说承诺的是「每小时 30 次
 * 检查」，按端点分别计数会把实际额度变成 30 的倍数。
 *
 * 数据库不可用时放行（fail-open）。限流是保护措施，不是功能本身；让它因为一次 500 就
 * 把所有检查挡在门外，比超发二十次更糟。降级期间仍有进程内那道闸，日志里会留下记录。
 */
import { createHash } from 'node:crypto';
import { dbConfigured, restBase, restKey } from '@/lib/db';

const HOUR_MS = 60 * 60 * 1000;
const HOUR_S = 3600;

type Policy = {
  /** 单个 IP 每小时 */
  perHour: number;
  /** 整站每小时，防止分布式刷量把函数调用额度烧光 */
  globalPerHour: number;
  message: string;
};

export const POLICIES = {
  check: {
    perHour: 30,
    globalPerHour: 1200,
    message:
      'That is 30 checks in an hour. Try again later, or run it on a schedule instead.',
  },
  subscribe: {
    perHour: 10,
    globalPerHour: 300,
    message: 'That is a lot of signups from one place. Try again later.',
  },
  // 样本扫描一次要拉 10 个页面，额度按「一次扫描」算，不按页面算
  sample: {
    perHour: 5,
    globalPerHour: 60,
    message: 'Five sample scans an hour is the free limit. The scheduled crawl is the paid part.',
  },
  // 短链写入：每条快照约 1KB，限制单 IP 刷库
  share: {
    perHour: 20,
    globalPerHour: 300,
    message: 'That is a lot of shared reports in one hour. Try again later.',
  },
  // 魔法链接：发信接口，防止被拿来给任意邮箱灌信
  auth: {
    perHour: 5,
    globalPerHour: 60,
    message: 'That is a lot of sign-in emails from one place. Try again later.',
  },
} satisfies Record<string, Policy>;

export type Scope = keyof typeof POLICIES;

export const RATE_LIMIT = POLICIES.check.perHour;

/* ---------------------------------------------------------------- 进程内 */

type Entry = { count: number; resetAt: number };

const buckets = new Map<string, Entry>();

export function clientKey(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

/**
 * 落在数据库里的桶名用 IP 的摘要，不用 IP 本身。
 * 计数器要活两个小时，而隐私页上写的是「never the address」——那就别写地址。
 * 有盐就加盐（同一份盐和邮箱表共用），没有盐也照样摘要，只是防不住枚举 IPv4。
 */
export function bucketKey(ip: string): string {
  const salt = (process.env.SUBSCRIBE_IP_SALT ?? '').trim();
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 24);
}

export function memoryTake(
  key: string,
  limit: number,
  windowMs = HOUR_MS
): { ok: boolean; remaining: number; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }

  if (bucket.count >= limit) {
    return { ok: false, remaining: 0, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count, retryAfter: 0 };
}

export function cleanup(): void {
  if (buckets.size < 5000) return;
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}

/* ---------------------------------------------------------------- 共享计数 */

type RemoteHit = { allowed: boolean; remaining: number; retryAfter: number };

async function remoteHit(bucket: string, limit: number): Promise<RemoteHit | null> {
  if (!dbConfigured()) return null;

  try {
    const res = await fetch(`${restBase()}/rest/v1/rpc/moose_rate_hit`, {
      method: 'POST',
      headers: {
        apikey: restKey(),
        authorization: `Bearer ${restKey()}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        p_bucket: bucket,
        p_window_seconds: HOUR_S,
        p_limit: limit,
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[ratelimit] rpc rejected', res.status, detail.slice(0, 160));
      return null;
    }

    const rows = (await res.json().catch(() => null)) as unknown;
    const row = Array.isArray(rows) ? (rows[0] as Record<string, unknown>) : null;
    if (!row) return null;

    return {
      allowed: row.allowed === true,
      remaining: Number(row.remaining ?? 0),
      retryAfter: Number(row.retry_after ?? 0),
    };
  } catch (error) {
    const err = error as Error;
    console.error('[ratelimit] rpc failed', err.name, err.message);
    return null;
  }
}

/* ---------------------------------------------------------------- 对外 */

export type QuotaResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfter: number; message: string };

export async function checkQuota(req: Request, scope: Scope = 'check'): Promise<QuotaResult> {
  const policy = POLICIES[scope];
  const ip = clientKey(req);

  const local = memoryTake(`${scope}:${ip}`, policy.perHour);
  if (!local.ok) {
    return { ok: false, retryAfter: local.retryAfter, message: policy.message };
  }

  // 两个计数并行打，总延迟等于一次往返
  const [byIp, bySite] = await Promise.all([
    remoteHit(`${scope}:ip:${bucketKey(ip)}`, policy.perHour),
    remoteHit(`${scope}:site`, policy.globalPerHour),
  ]);

  if (byIp && !byIp.allowed) {
    return { ok: false, retryAfter: byIp.retryAfter || 600, message: policy.message };
  }

  if (bySite && !bySite.allowed) {
    return {
      ok: false,
      retryAfter: bySite.retryAfter || 300,
      message: 'The checker is at capacity right now. Try again in a few minutes.',
    };
  }

  return { ok: true, remaining: byIp ? byIp.remaining : local.remaining };
}