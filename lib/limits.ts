/**
 * 计划档位与额度上限。不接真实支付：plan 字段存在 moose_users / moose_sites，
 * 这里只判档位对应的额度。新增档位时同步 lib/plans.ts 的对外文案。
 */

export type PlanId = 'free' | 'solo' | 'agency';

export type PlanLimits = {
  /** 可监控站点数；free 为 0，Pro 功能不对免费层开放 */
  maxSites: number;
  /** 单次爬取页数上限 */
  maxPages: number;
  /** 重跑频率：weekly / daily */
  schedule: 'weekly' | 'daily';
  /** 历史保留天数 */
  historyDays: number;
  /** 是否白标（去 Logo / 可换品牌色） */
  whiteLabel: boolean;
};

/**
 * 一次爬取批次（手动或定时）消耗的积分。免费单页检查不扣费；
 * 积分只留给站点爬取（注册赠送 25，见 moose_users 默认值）。
 */
export const CREDITS_PER_CRAWL = 5;

export const PLAN_LIMITS: Record<PlanId, PlanLimits> = {
  free: { maxSites: 0, maxPages: 0, schedule: 'weekly', historyDays: 30, whiteLabel: false },
  solo: { maxSites: 10, maxPages: 500, schedule: 'weekly', historyDays: 90, whiteLabel: false },
  agency: { maxSites: 50, maxPages: 500, schedule: 'daily', historyDays: 730, whiteLabel: true },
};

const RANK: Record<PlanId, number> = { free: 0, solo: 1, agency: 2 };

export function normalizePlan(plan: string | null | undefined): PlanId {
  if (plan === 'solo' || plan === 'agency') return plan;
  return 'free';
}

export function planRank(plan: string | null | undefined): number {
  return RANK[normalizePlan(plan)];
}

export function isPro(plan: string | null | undefined): boolean {
  return planRank(plan) > 0;
}

export function limitsFor(plan: string | null | undefined): PlanLimits {
  return PLAN_LIMITS[normalizePlan(plan)];
}

/** current 档位是否达到 required 档位。 */
export function planAtLeast(current: string | null | undefined, required: PlanId): boolean {
  return planRank(current) >= RANK[required];
}
