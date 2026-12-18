import { NextResponse } from 'next/server';
import { checkQuota, cleanup } from '@/lib/ratelimit';
import { dbConfigured } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { createAccount } from '@/lib/users';
import { SESSION_COOKIE, sessionToken, sessionCookieOptions } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 200;

/** 注册：邮箱 + 密码。哈希在服务端算，明文不进库、不进日志。 */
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

  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return NextResponse.json({ ok: false, code: 'bad-email' }, { status: 400 });
  }
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return NextResponse.json(
      { ok: false, code: 'weak-password', error: `Password needs to be at least ${MIN_PASSWORD} characters.` },
      { status: 400 }
    );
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

  let passwordHash: string;
  try {
    passwordHash = await hashPassword(password);
  } catch (error) {
    console.error('[auth] hash failed', (error as Error).message);
    return NextResponse.json({ ok: false, code: 'upstream' }, { status: 502 });
  }

  const result = await createAccount(email, passwordHash);
  if (!result.ok) {
    if (result.code === 'duplicate') {
      return NextResponse.json(
        { ok: false, code: 'duplicate', error: 'That email is already registered. Sign in instead.' },
        { status: 409 }
      );
    }
    console.error('[auth] create failed', result.code);
    return NextResponse.json({ ok: false, code: 'upstream' }, { status: 502 });
  }

  const res = NextResponse.json({ ok: true, email: result.user.email });
  res.cookies.set(SESSION_COOKIE, sessionToken(email), sessionCookieOptions());
  return res;
}

export async function GET() {
  return NextResponse.json({ ok: false, code: 'method-not-allowed' }, { status: 405 });
}
