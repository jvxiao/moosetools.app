/**
 * 账户邮箱确认链接落点。GET 进来验签 → 回写 email_confirmed_at → 302 到 /confirmed/。
 *
 * 和订阅确认（/subscribe/confirm/）同一套 HMAC token：链接只发到对应邮箱，
 * 能证明收件权就够了。失败也 302：区分「token 错」和「没有这个邮箱」对攻击者有用。
 */
import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/token';
import { confirmEmail, findUserByEmail } from '@/lib/users';
import { dbConfigured } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

function redirect(target: string, req: Request): NextResponse {
  return NextResponse.redirect(new URL(target, req.url), 302);
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const email = params.get('e');
  const token = params.get('t');

  if (!email || !token || !verifyToken(email, token)) {
    return redirect('/confirmed/?state=invalid', req);
  }
  if (!dbConfigured()) return redirect('/confirmed/?state=disabled', req);

  const user = await findUserByEmail(email);
  if (!user) return redirect('/confirmed/?state=invalid', req);

  const result = await confirmEmail(email);
  if (!result.ok) return redirect('/confirmed/?state=error', req);

  return redirect('/confirmed/?state=account', req);
}
