/**
 * 受保护 API 的会话解析：从 HttpOnly cookie 验签出邮箱，再查回用户。
 * 路由处理器里不能用 req.cookies，统一走 next/headers 的 cookies()。
 */
import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySessionToken } from './auth';
import { findUserByEmail, type UserRow } from './users';

export type Session = { email: string; user: UserRow };

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies();
  const email = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value ?? '');
  if (!email) return null;
  const user = await findUserByEmail(email);
  return user ? { email, user } : null;
}
