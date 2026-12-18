import { NextResponse } from 'next/server';
import { checkQuota, cleanup } from '@/lib/ratelimit';
import { dbConfigured } from '@/lib/db';
import { mailConfigured, sendMail } from '@/lib/mail';
import { magicToken } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;

/**
 * 发魔法链接。不区分「已注册 / 未注册」：两种情况回同一个成功提示，
 * 否则接口会被用来枚举已注册邮箱。
 *
 * 没配发信或数据库时返回 503，前端如实显示「此环境未开通」，
 * 不假装邮件已经寄出。
 */
export async function POST(req: Request) {
  cleanup();

  let body: { email?: unknown };
  try {
    body = (await req.json()) as { email?: unknown };
  } catch {
    return NextResponse.json({ ok: false, code: 'bad-body' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return NextResponse.json({ ok: false, code: 'bad-email' }, { status: 400 });
  }

  const quota = await checkQuota(req, 'auth');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  if (!mailConfigured()) {
    return NextResponse.json(
      { ok: false, code: 'mail-disabled', error: 'Sign-in email is not configured in this environment.' },
      { status: 503 }
    );
  }
  if (!dbConfigured()) {
    return NextResponse.json(
      { ok: false, code: 'not-configured', error: 'Accounts are not wired up in this environment.' },
      { status: 503 }
    );
  }

  const origin = new URL(req.url).origin;
  const link = `${origin}/auth/verify/?t=${magicToken(email)}`;

  const mail = await sendMail({
    to: email,
    subject: 'Sign in to MooseTools',
    replyTo: 'support@moosetools.app',
    text: [
      'Click the link below to sign in, or create your account if this is your first time.',
      'The link expires in 15 minutes.',
      '',
      link,
      '',
      'If you did not request this sign-in, ignore this email — nothing is created or changed.',
      '',
      '— MooseTools',
      origin,
    ].join('\n'),
  });

  if (!mail.ok) {
    console.error('[auth] mail failed', mail.error);
    return NextResponse.json(
      { ok: false, code: 'mail-failed', error: 'The sign-in email could not be sent. Try again in a moment.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: false, code: 'method-not-allowed' }, { status: 405 });
}
