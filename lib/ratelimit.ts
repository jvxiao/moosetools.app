/**
 * 进程内限流。每个实例一份计数，无服务器环境下不是全局精确值——够挡住脚本刷量，
 * 真要严格配额得换 KV/Redis。等付费层上线时一起换。
 *
 * 所有 /api/check 与 /api/inspect/* 共用同一个桶：用户看到的是「每小时 30 次检查」
 * 这一条承诺，按端点分别计数会让实际额度变成 30 的倍数。
 */
const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 30;

const buckets = new Map<string, { count: number; resetAt: number }>();

export const RATE_LIMIT = LIMIT;

export function clientKey(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

export function takeToken(key: string): { ok: boolean; remaining: number; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true, remaining: LIMIT - 1, retryAfter: 0 };
  }

  if (bucket.count >= LIMIT) {
    return { ok: false, remaining: 0, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }

  bucket.count += 1;
  return { ok: true, remaining: LIMIT - bucket.count, retryAfter: 0 };
}

export function cleanup(): void {
  if (buckets.size < 5000) return;
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}

export function rateLimited(retryAfter: number): { code: string; error: string; retryAfter: number } {
  return {
    code: 'rate-limited',
    error: `That is ${LIMIT} checks in an hour. Try again later, or run it on a schedule instead.`,
    retryAfter,
  };
}