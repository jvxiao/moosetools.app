/**
 * 历史保留清理。按档位保留天数删除过期的检查记录与爬取批次；
 * moose_crawl_pages 在表结构上对 moose_crawls 是 on delete cascade，
 * 删掉旧爬取后分页结果自动跟着删，不需要单独清。
 *
 * 保留口径：free 30 天、solo 90 天、agency 730 天（见 lib/limits.ts）。
 * 短链快照（moose_shares）不在这里清：链接一旦被分享出去，快照就是承诺。
 */
import { dbConfigured, restBase, restKey } from './db';
import { limitsFor } from './limits';

const TIMEOUT_MS = 6000;
const DAY_MS = 24 * 60 * 60 * 1000;

function headers(): Record<string, string> {
  return {
    apikey: restKey(),
    authorization: `Bearer ${restKey()}`,
    'content-type': 'application/json',
    prefer: 'return=representation',
  };
}

/** 某档位的保留截止时间；historyDays 为 0 表示永久保留，返回 null。 */
export function retentionCutoff(plan: string, now: Date = new Date()): Date | null {
  const days = limitsFor(plan).historyDays;
  if (!days || days <= 0) return null;
  return new Date(now.getTime() - days * DAY_MS);
}

type PruneResult =
  | { ok: true; users: number; checks: number; crawls: number }
  | { ok: false; code: 'not-configured' | 'upstream' | 'timeout' };

/** 扫一遍账户，删掉各自档位下已过期的检查与爬取记录。 */
export async function pruneExpiredHistory(now: Date = new Date()): Promise<PruneResult> {
  if (!dbConfigured()) return { ok: false, code: 'not-configured' };

  let users: { email: string; plan: string }[] = [];
  try {
    const res = await fetch(`${restBase()}/rest/v1/moose_users?select=email,plan`, {
      headers: headers(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error('[retention] users rejected', res.status);
      return { ok: false, code: 'upstream' };
    }
    users = (await res.json().catch(() => [])) as { email: string; plan: string }[];
  } catch (error) {
    const err = error as Error;
    console.error('[retention] users failed', err.name, err.message);
    return { ok: false, code: err.name === 'TimeoutError' ? 'timeout' : 'upstream' };
  }

  let checks = 0;
  let crawls = 0;

  for (const user of users) {
    const cutoff = retentionCutoff(user.plan, now);
    if (!cutoff) continue;

    const email = encodeURIComponent(user.email);
    const iso = encodeURIComponent(cutoff.toISOString());

    try {
      const checksRes = await fetch(
        `${restBase()}/rest/v1/moose_checks?user_email=eq.${email}&created_at=lt.${iso}`,
        { method: 'DELETE', headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
      );
      if (checksRes.ok) {
        const removed = (await checksRes.json().catch(() => [])) as unknown[];
        checks += Array.isArray(removed) ? removed.length : 0;
      } else {
        console.error('[retention] checks delete rejected', user.email, checksRes.status);
      }

      const crawlsRes = await fetch(
        `${restBase()}/rest/v1/moose_crawls?user_email=eq.${email}&started_at=lt.${iso}`,
        { method: 'DELETE', headers: headers(), signal: AbortSignal.timeout(TIMEOUT_MS) }
      );
      if (crawlsRes.ok) {
        const removed = (await crawlsRes.json().catch(() => [])) as unknown[];
        crawls += Array.isArray(removed) ? removed.length : 0;
      } else {
        console.error('[retention] crawls delete rejected', user.email, crawlsRes.status);
      }
    } catch (error) {
      const err = error as Error;
      console.error('[retention] delete failed', user.email, err.name, err.message);
    }
  }

  return { ok: true, users: users.length, checks, crawls };
}
