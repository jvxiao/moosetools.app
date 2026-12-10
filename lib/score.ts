import type { Issue, Severity } from './rules';
import { SEVERITY_WEIGHT } from './rules';

export type ScoreResult = {
  score: number;
  grade: 'Good' | 'Needs work' | 'Risky' | 'Broken';
  counts: Record<Severity, number>;
  penalty: number;
};

/** 每个权重点扣 2.2 分：高=6.6，中=4.4，低=2.2 */
const PENALTY_PER_POINT = 2.2;
/** 同一条规则最多计 3 次，避免「一处问题重复 80 次」把分数直接打到 0 */
const MAX_PER_RULE = 3;

export function scoreIssues(issues: Issue[]): ScoreResult {
  const counts: Record<Severity, number> = { high: 0, medium: 0, low: 0 };
  const byRule = new Map<string, { severity: Severity; count: number }>();

  for (const issue of issues) {
    counts[issue.severity] += 1;
    const entry = byRule.get(issue.id);
    if (entry) entry.count += 1;
    else byRule.set(issue.id, { severity: issue.severity, count: 1 });
  }

  let penalty = 0;
  for (const { severity, count } of byRule.values()) {
    penalty += SEVERITY_WEIGHT[severity] * Math.min(count, MAX_PER_RULE);
  }

  const score = Math.max(0, Math.min(100, Math.round(100 - penalty * PENALTY_PER_POINT)));

  const grade: ScoreResult['grade'] =
    score >= 90 ? 'Good' : score >= 70 ? 'Needs work' : score >= 50 ? 'Risky' : 'Broken';

  return { score, grade, counts, penalty };
}