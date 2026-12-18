import { NextResponse } from 'next/server';
import { checkQuota, cleanup } from '@/lib/ratelimit';
import { dbConfigured } from '@/lib/db';
import { authenticate } from '@/lib/users';
import { SESSION_COOKIE, sessionToken, sessionCookieOptions } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

/**
 * 登录：邮箱 + 密码。用户不存在和密码错误回同一个提示，
 * 避免接口被用来枚举已注册邮箱。
 */
export async function POST(req: Request) {
  cleanup();

  let body: { email?: unknown; password?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json({ ok: false, code: 'bad-body' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    return NextResponse.json({ ok: false, code: 'missing-credentials' }, { status: 400 });
  }

  const quota = await checkQuota(req, 'auth');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  if (!dbConfigured()) {
    return NextResponse.json(
      { ok: false, code: 'not-configured', error: 'Accounts are not wired up in this environment.' },
      { status: 503 }
    );
  }

  const result = await authenticate(email, password);
  if (!result.ok) {
    if (result.code === 'invalid') {
      return NextResponse.json(
        { ok: false, code: 'invalid', error: 'Email or password is incorrect.' },
        { status: 401 }
      );
    }
    console.error('[auth] login failed', result.code);
    return NextResponse.json({ ok: false, code: 'upstream' }, { status: 502 });
  }

  if (!result.user.emailConfirmedAt) {
    return NextResponse.json(
      {
        ok: false,
        code: 'email-not-confirmed',
        error: 'Check your inbox and confirm your email before signing in.',
      },
      { status: 403 }
    );
  }

  const res = NextResponse.json({ ok: true, email: result.user.email });
  res.cookies.set(SESSION_COOKIE, sessionToken(email), sessionCookieOptions());
  return res;
}

export async function GET() {
  return NextResponse.json({ ok: false, code: 'method-not-allowed' }, { status: 405 });
}
