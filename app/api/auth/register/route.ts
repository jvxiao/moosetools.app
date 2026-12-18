import { NextResponse } from 'next/server';
import { checkQuota, cleanup } from '@/lib/ratelimit';
import { dbConfigured } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { createPendingAccount, confirmEmail } from '@/lib/users';
import { accountConfirmUrl } from '@/lib/token';
import { mailConfigured, sendMail } from '@/lib/mail';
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

  const result = await createPendingAccount(email, passwordHash);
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

  // 配了邮件渠道就发确认信，确认前不发会话 cookie；没配邮件渠道时退回旧行为，
  // 否则本地和未接 Resend 的环境会被永久卡在待确认状态。
  if (mailConfigured()) {
    const origin = new URL(req.url).origin;
    const link = accountConfirmUrl(origin, email);
    const sent = await sendMail({
      to: email,
      subject: 'Confirm your MooseTools account',
      replyTo: 'support@moosetools.app',
      text: [
        'Confirm your email to finish creating your MooseTools account.',
        '',
        link,
        '',
        'If you did not sign up, you can ignore this message.',
        '',
        '— MooseTools',
      ].join('\n'),
    });
    if (!sent.ok) {
      // 信发不出去不能让用户白注册：直接在库内标记已确认，登录链路照常走。
      await confirmEmail(email);
      const res = NextResponse.json({ ok: true, email: result.user.email, needsConfirmation: false });
      res.cookies.set(SESSION_COOKIE, sessionToken(email), sessionCookieOptions());
      return res;
    }
    return NextResponse.json({ ok: true, email: result.user.email, needsConfirmation: true });
  }

  await confirmEmail(email);
  const res = NextResponse.json({ ok: true, email: result.user.email, needsConfirmation: false });
  res.cookies.set(SESSION_COOKIE, sessionToken(email), sessionCookieOptions());
  return res;
}

export async function GET() {
  return NextResponse.json({ ok: false, code: 'method-not-allowed' }, { status: 405 });
}
