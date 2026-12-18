/**
 * 会话签名 cookie。纯 node:crypto，不引会话库。
 *
 * 会话令牌存在 HttpOnly cookie 里，只装签名后的邮箱地址；每次请求验签，
 * 不查库。换 AUTH_SECRET 会让所有旧会话失效，这是故意的。
 *
 * 注意：本文件只能在服务端用。cookie 选项里的 secure 按 NODE_ENV 判定，
 * 本地 http 开发不打 secure，线上 https 才打。
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'moose_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function secret(): string {
  return (
    process.env.AUTH_SECRET ??
    process.env.SUBSCRIBE_TOKEN_SECRET ??
    process.env.SUBSCRIBE_IP_SALT ??
    'moosetools-dev-auth'
  ).trim();
}

type Payload = { e: string; i: number; exp: number };

function b64url(bytes: Buffer): string {
  return bytes.toString('base64url');
}

function sign(payloadB64: string): string {
  return createHmac('sha256', secret()).update(payloadB64).digest('base64url');
}

function makeToken(email: string, ttlMs: number): string {
  const now = Date.now();
  const payload: Payload = { e: email.toLowerCase(), i: now, exp: now + ttlMs };
  const body = b64url(Buffer.from(JSON.stringify(payload), 'utf8'));
  return `${body}.${sign(body)}`;
}

function verifyToken(token: string, ttlMs: number): string | null {
  if (!token || typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;

  const expected = sign(body);
  if (sig.length !== expected.length) return null;
  try {
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  } catch {
    return null;
  }

  let payload: Payload;
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Payload;
  } catch {
    return null;
  }

  const now = Date.now();
  if (!payload.e || typeof payload.e !== 'string') return null;
  if (typeof payload.exp !== 'number' || payload.exp <= now) return null;
  if (payload.i > now || payload.exp - payload.i > ttlMs + 60_000) return null;

  return payload.e.toLowerCase();
}

export function sessionToken(email: string): string {
  return makeToken(email, SESSION_TTL_MS);
}

export function verifySessionToken(token: string): string | null {
  return verifyToken(token, SESSION_TTL_MS);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_TTL_MS / 1000,
  };
}
