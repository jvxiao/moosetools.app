/**
 * 重发账户确认信。对「邮箱是否存在」保持沉默：无论查到与否都回 200，
 * 避免接口被用来枚举已注册地址。邮件渠道没配时静默不发。
 */
import { NextResponse } from 'next/server';
import { checkQuota, cleanup } from '@/lib/ratelimit';
import { dbConfigured } from '@/lib/db';
import { findUserByEmail } from '@/lib/users';
import { accountConfirmUrl } from '@/lib/token';
import { mailConfigured, sendMail } from '@/lib/mail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

export async function POST(req: Request) {
  cleanup();

  let body: { email?: unknown };
  try {
    body = (await req.json()) as { email?: unknown };
  } catch {
    return NextResponse.json({ ok: false, code: 'bad-body' }, { status: 400 });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email) return NextResponse.json({ ok: false, code: 'missing-email' }, { status: 400 });

  const quota = await checkQuota(req, 'auth');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  if (!dbConfigured() || !mailConfigured()) {
    // 不暴露环境差异：前端按成功提示即可。
    return NextResponse.json({ ok: true });
  }

  const user = await findUserByEmail(email);
  if (user && !user.emailConfirmedAt) {
    const origin = new URL(req.url).origin;
    await sendMail({
      to: email,
      subject: 'Confirm your MooseTools account',
      replyTo: 'support@moosetools.app',
      text: [
        'Here is another confirmation link for your MooseTools account.',
        '',
        accountConfirmUrl(origin, email),
        '',
        'If you did not sign up, you can ignore this message.',
        '',
        '— MooseTools',
      ].join('\n'),
    });
  }

  return NextResponse.json({ ok: true });
}

export async function GET() {
  return NextResponse.json({ ok: false, code: 'method-not-allowed' }, { status: 405 });
}
