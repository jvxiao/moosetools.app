/**
 * 短链分享：把报告快照存进 moose_shares，换一个 8 位 id。
 *
 * 为什么需要它：完整快照 gzip 后仍有几百到上千字符，贴进微信、Slack、邮件时
 * 经常被截断，而截断的链接无法恢复。短链只有 /r/xxxxxxxx，聊天软件不会切。
 *
 * 与 ?d= 长链的关系：两条路径并存。长链仍然可用（不依赖数据库、可离线解码），
 * 短链是优先路径；数据库不可用时前端自动退回长链，分享不会失败。
 *
 * 只在服务端调用（service role key 绕过 RLS），不能被客户端组件 import。
 */
import { randomBytes } from 'node:crypto';
import { dbConfigured, restBase, restKey } from './db';
import { isSnapshot, type ShareSnapshot } from './share';

export const SHARE_TABLE = 'moose_shares';
const ID_LENGTH = 8;
const MAX_PAYLOAD_CHARS = 12_000;
const TIMEOUT_MS = 6000;

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export function newShareId(): string {
  const bytes = randomBytes(ID_LENGTH);
  let out = '';
  for (let i = 0; i < ID_LENGTH; i += 1) {
    out += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return out;
}

/** 短链 id 只允许 base62，防止把任意字符串拼进 PostgREST 查询。 */
export function isValidShareId(id: string): boolean {
  return /^[A-Za-z0-9]{6,12}$/.test(id);
}

export type CreateShareResult =
  | { ok: true; id: string }
  | { ok: false; code: 'not-configured' | 'invalid' | 'too-large' | 'upstream' | 'timeout' };

export async function createShare(snapshot: ShareSnapshot): Promise<CreateShareResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  let payload: string;
  try {
    payload = JSON.stringify(snapshot);
  } catch {
    return { ok: false, code: 'invalid' };
  }
  if (payload.length > MAX_PAYLOAD_CHARS) return { ok: false, code: 'too-large' };

  // 8 位 base62 有 218 万亿种组合，主键冲突概率极低；真冲突时换 id 重试三次。
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = newShareId();
    try {
      const res = await fetch(`${restBase()}/rest/v1/${SHARE_TABLE}`, {
        method: 'POST',
        headers: {
          apikey: restKey(),
          authorization: `Bearer ${restKey()}`,
          'content-type': 'application/json',
          prefer: 'return=minimal',
        },
        body: JSON.stringify([{ id, payload: snapshot }]),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (res.status === 201) return { ok: true, id };

      // 409/23505 = 主键冲突，换一个 id 再试；其他错误不重试。
      if (res.status === 409) continue;

      const detail = await res.text().catch(() => '');
      console.error('[shares] insert rejected', res.status, detail.slice(0, 200));
      return { ok: false, code: 'upstream' };
    } catch (error) {
      const err = error as Error;
      console.error('[shares] insert failed', err.name, err.message);
      return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
    }
  }

  return { ok: false, code: 'upstream' };
}

export async function getShare(id: string): Promise<ShareSnapshot | null> {
  if (!isValidShareId(id) || !dbConfigured()) return null;

  try {
    const res = await fetch(
      `${restBase()}/rest/v1/${SHARE_TABLE}?id=eq.${encodeURIComponent(id)}&select=payload`,
      {
        headers: {
          apikey: restKey(),
          authorization: `Bearer ${restKey()}`,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );
    if (!res.ok) {
      console.error('[shares] fetch rejected', res.status);
      return null;
    }

    const rows = (await res.json().catch(() => [])) as { payload?: unknown }[];
    const payload = Array.isArray(rows) ? rows[0]?.payload : null;
    return isSnapshot(payload) ? payload : null;
  } catch (error) {
    const err = error as Error;
    console.error('[shares] fetch failed', err.name, err.message);
    return null;
  }
}
