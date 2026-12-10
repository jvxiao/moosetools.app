import { NextResponse } from 'next/server';
import { InspectError, inspect } from '@/lib/inspect';
import { cleanup, clientKey, rateLimited, takeToken } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

type Params = { params: Promise<{ kind: string }> };

async function handle(request: Request, kind: string): Promise<NextResponse> {
  const target = new URL(request.url).searchParams.get('url');

  if (!target) {
    return NextResponse.json(
      { ok: false, code: 'missing-url', error: 'Pass ?url=example.com.' },
      { status: 400 }
    );
  }

  const limit = takeToken(clientKey(request));
  if (!limit.ok) {
    const payload = rateLimited(limit.retryAfter);
    return NextResponse.json(
      { ok: false, code: payload.code, error: payload.error },
      { status: 429, headers: { 'retry-after': String(payload.retryAfter) } }
    );
  }

  try {
    const result = await inspect(kind, target);
    return NextResponse.json({ ok: true, result }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    if (error instanceof InspectError) {
      return NextResponse.json({ ok: false, code: error.code, error: error.message }, { status: error.status });
    }
    console.error('[inspect] unexpected failure', kind, error);
    return NextResponse.json(
      { ok: false, code: 'internal', error: 'The checker hit an unexpected error. Try again.' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request, { params }: Params) {
  cleanup();
  const { kind } = await params;
  return handle(request, kind);
}