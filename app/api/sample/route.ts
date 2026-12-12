import { NextResponse } from 'next/server';
import { AuditError } from '@/lib/audit';
import { sampleSite } from '@/lib/sample';
import { checkQuota, cleanup, POLICIES } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// 十个页面、并发四，最坏情况要几十秒。免费额度里这是最重的一次请求。
export const maxDuration = 60;

async function handle(req: Request, rawUrl: string | null): Promise<NextResponse> {
  if (!rawUrl) {
    return NextResponse.json(
      { ok: false, code: 'missing-url', error: 'Pass ?url= or a JSON body with a url field.' },
      { status: 400 }
    );
  }

  const quota = await checkQuota(req, 'sample');
  if (!quota.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: 'rate-limited',
        error: quota.message,
        quota: { remaining: 0, limit: POLICIES.sample.perHour, retryAfter: quota.retryAfter },
      },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  try {
    const result = await sampleSite(rawUrl);
    return NextResponse.json(
      { ...result, quota: { remaining: quota.remaining, limit: POLICIES.sample.perHour } },
      { headers: { 'cache-control': 'no-store' } }
    );
  } catch (error) {
    if (error instanceof AuditError) {
      return NextResponse.json(
        { ok: false, code: error.code, error: error.message },
        { status: error.status }
      );
    }
    console.error('[sample] unexpected failure', error);
    return NextResponse.json(
      {
        ok: false,
        code: 'internal',
        error: `The scan stopped partway through. Try again, or check a single page — that path is lighter.`,
      },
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