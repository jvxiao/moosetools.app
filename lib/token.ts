/**
 * 订阅确认的签名。不新建表、不加列，token 由 HMAC(email) 直接算出来。
 *
 * 为什么不用「往表里存一个随机 token」：那要多一次写、多一列、多一份过期清理，
 * 而这里要证明的事情只有一件——「点这个链接的人，能收到这个邮箱的信」。
 * 链接只发到那个邮箱，所以 HMAC 足够；它拦不住的是「有人替别人点」，但那本来就不是威胁。
 *
 * 换 SUBSCRIBE_TOKEN_SECRET 会让已发出的确认链接全部失效。这是故意的：
 * 如果密钥泄露，唯一的补救办法就是让旧链接作废。
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

function secret(): string {
  return (
    process.env.SUBSCRIBE_TOKEN_SECRET ??
    process.env.SUBSCRIBE_IP_SALT ??
    'moosetools-dev-token'
  ).trim();
}

export function confirmToken(email: string): string {
  return createHmac('sha256', secret()).update(email.toLowerCase()).digest('base64url').slice(0, 32);
}

export function verifyToken(email: string, token: string): boolean {
  const expected = confirmToken(email);
  if (token.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(token), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function confirmUrl(origin: string, email: string): string {
  const params = new URLSearchParams({ e: email, t: confirmToken(email) });
  return `${origin}/subscribe/confirm/?${params.toString()}`;
}

/** 账户邮箱确认链接，落点 /confirm-account/。 */
export function accountConfirmUrl(origin: string, email: string): string {
  const params = new URLSearchParams({ e: email, t: confirmToken(email) });
  return `${origin}/confirm-account/?${params.toString()}`;
}