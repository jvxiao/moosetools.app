import { NextResponse } from 'next/server';
import { auditPage, AuditError } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * 进程内限流。每个实例一份计数，无服务器环境下不是全局精确值——够挡住脚本刷量，
 * 真要严格配额得换 KV/Redis。等付费层上线时一起换。
 */
const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 30;
const buckets = new Map<string, { count: number; resetAt: number }>();

function clientKey(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}

function takeToken(key: string): { ok: boolean; remaining: number; retryAfter: number } {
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

function cleanup() {
  if (buckets.size < 5000) return;
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}

async function handle(req: Request, rawUrl: string | null): Promise<NextResponse> {
  if (!rawUrl) {
    return NextResponse.json(
      { ok: false, code: 'missing-url', error: 'Pass ?url= or a JSON body with a url field.' },
      { status: 400 }
    );
  }

  const limit = takeToken(clientKey(req));
  if (!limit.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: 'rate-limited',
        error: `That is ${LIMIT} checks in an hour. Try again later, or run it on a schedule instead.`,
      },
      { status: 429, headers: { 'retry-after': String(limit.retryAfter) } }
    );
  }

  try {
    const result = await auditPage(rawUrl);
    return NextResponse.json(result, {
      headers: { 'cache-control': 'no-store' },
    });
  } catch (error) {
    if (error instanceof AuditError) {
      return NextResponse.json(
        { ok: false, code: error.code, error: error.message },
        { status: error.status }
      );
    }
    console.error('[audit] unexpected failure', error);
    return NextResponse.json(
      { ok: false, code: 'internal', error: 'The checker hit an unexpected error. Try again.' },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  cleanup();
  const url = new URL(req.url).searchParams.get('url');
  return handle(req, url);
}

export async function POST(req: Request) {
  cleanup();
  let url: string | null = null;
  try {
    const body = (await req.json()) as { url?: string };
    url = body?.url ?? null;
  } catch {
    url = null;
  }
  return handle(req, url);
}