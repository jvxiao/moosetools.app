import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { auditPage, AuditError } from '@/lib/audit';
import { checkQuota, cleanup, RATE_LIMIT } from '@/lib/ratelimit';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { recordCheck } from '@/lib/history';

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
      {
        ok: false,
        code: 'rate-limited',
        error: quota.message,
        quota: { remaining: 0, limit: RATE_LIMIT, retryAfter: quota.retryAfter },
      },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  try {
    const result = await auditPage(rawUrl);

    // 登录用户才落历史；记录失败只进日志，不影响本次检查返回。
    const cookieStore = await cookies();
    const sessionEmail = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value ?? '');
    if (sessionEmail) {
      recordCheck({
        email: sessionEmail,
        url: result.finalUrl,
        host: result.host,
        score: result.score,
        grade: result.grade,
        issuesCount: result.issues.length,
        status: result.status,
      }).catch((error) => console.error('[history] record skipped', (error as Error).message));
    }

    // 剩余额度跟着报告一起回去。前端把它当提示，不当门槛——
    // 用户知道还剩几次，才不会在关键时刻撞上 429。
    return NextResponse.json(
      { ...result, quota: { remaining: quota.remaining, limit: RATE_LIMIT } },
      { headers: { 'cache-control': 'no-store' } }
    );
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