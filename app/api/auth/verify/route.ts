import { NextResponse } from 'next/server';
import { SESSION_COOKIE, verifyMagicToken, sessionToken, sessionCookieOptions } from '@/lib/auth';
import { recordLogin } from '@/lib/users';
import { dbConfigured } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 邮件链接落点：验签 → 登录落地（新用户自动注册，送 25 积分）→
 * 种会话 cookie → 303 到 /account。
 *
 * 失败一律 302 回 /login 并带状态参数，不在地址栏暴露令牌细节。
 */
export async function GET(req: Request) {
  const target = new URL(req.url);
  const token = target.searchParams.get('t') ?? '';
  const email = verifyMagicToken(token);

  const fail = (state: string) => NextResponse.redirect(new URL(`/login/?error=${state}`, req.url), 302);

  if (!email) return fail('invalid');
  if (!dbConfigured()) return fail('disabled');

  const result = await recordLogin(email);
  if (!result.ok) {
    console.error('[auth] login failed', result.code);
    return fail('error');
  }

  const res = NextResponse.redirect(new URL('/account/', req.url), 303);
  res.cookies.set(SESSION_COOKIE, sessionToken(email), sessionCookieOptions());
  return res;
}
