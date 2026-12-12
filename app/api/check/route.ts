import { NextResponse } from 'next/server';
import { auditPage, AuditError } from '@/lib/audit';
import { checkQuota, cleanup } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

async function handle(req: Request, rawUrl: string | null): Promise<NextResponse> {
  if (!rawUrl) {
    return NextResponse.json(
      { ok: false, code: 'missing-url', error: 'Pass ?url= or a JSON body with a url field.' },
      { status: 400 }
    );
  }

  const quota = await checkQuota(req, 'check');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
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