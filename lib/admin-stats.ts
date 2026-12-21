/**
 * /admin 面板里的纯计算：日桶、套餐分布、主机排行、均分、管理员判定。
 *
 * 单独一个文件的意义：这些函数不碰 fetch、不碰 next/headers，可以被
 * 客户端组件和 tests/engine.test.cjs 直接引用。数据访问在 lib/admin.ts。
 */

export type DayBucket = { date: string; count: number };

export type HostSummary = { host: string; checks: number; avgScore: number | null };

export type ScoredRow = { score?: number | null };

/** 最近 N 天（含今天，UTC 计日）每天的条数；没有数据的日期补 0。 */
export function bucketByDay(
  timestamps: Array<string | null | undefined>,
  days: number,
  now: Date = new Date()
): DayBucket[] {
  const span = Math.max(1, Math.floor(days));
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  cursor.setUTCDate(cursor.getUTCDate() - (span - 1));

  const buckets = new Map<string, number>();
  for (let i = 0; i < span; i += 1) {
    const day = new Date(cursor.getTime());
    day.setUTCDate(cursor.getUTCDate() + i);
    buckets.set(day.toISOString().slice(0, 10), 0);
  }

  for (const stamp of timestamps) {
    if (!stamp) continue;
    const when = new Date(stamp);
    if (Number.isNaN(when.getTime())) continue;
    const key = when.toISOString().slice(0, 10);
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }

  return Array.from(buckets, ([date, count]) => ({ date, count }));
}

/** 套餐分布。三个档位始终在结果里，前端画条不用判空。 */
export function summarizePlans(rows: Array<{ plan?: string | null }>): Record<string, number> {
  const counts: Record<string, number> = { free: 0, solo: 0, agency: 0 };
  for (const row of rows) {
    const plan = (row.plan ?? 'free').toLowerCase();
    counts[plan] = (counts[plan] ?? 0) + 1;
  }
  return counts;
}

/** 检查次数最多的主机，附平均分（该主机有分数的那几条）。 */
export function summarizeHosts(rows: Array<{ host?: string | null; score?: number | null }>, limit = 5): HostSummary[] {
  const grouped = new Map<string, { checks: number; sum: number; scored: number }>();
  for (const row of rows) {
    const host = (row.host ?? '').trim().toLowerCase();
    if (!host) continue;
    const entry = grouped.get(host) ?? { checks: 0, sum: 0, scored: 0 };
    entry.checks += 1;
    if (typeof row.score === 'number' && Number.isFinite(row.score)) {
      entry.sum += row.score;
      entry.scored += 1;
    }
    grouped.set(host, entry);
  }

  const take = Math.max(1, Math.floor(limit));
  return Array.from(grouped, ([host, entry]) => ({
    host,
    checks: entry.checks,
    avgScore: entry.scored > 0 ? Math.round(entry.sum / entry.scored) : null,
  }))
    .sort((a, b) => b.checks - a.checks || a.host.localeCompare(b.host))
    .slice(0, take);
}

/** 有分数的行取整平均；一条都没有回 null，前端显示「—」而不是 0。 */
export function averageScore(rows: ScoredRow[]): number | null {
  let sum = 0;
  let scored = 0;
  for (const row of rows) {
    if (typeof row.score === 'number' && Number.isFinite(row.score)) {
      sum += row.score;
      scored += 1;
    }
  }
  return scored > 0 ? Math.round(sum / scored) : null;
}

/**
 * 管理员判定：库里的 is_admin 为准，ADMIN_EMAILS（逗号分隔）兜底。
 * 后者只给本地开发和「迁移还没跑」的环境用，不是长期权限模型。
 */
export function isAdminAccount(user: { email: string; isAdmin?: boolean }, envList = ''): boolean {
  if (user.isAdmin === true) return true;
  const allowed = envList
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes((user.email ?? '').trim().toLowerCase());
}