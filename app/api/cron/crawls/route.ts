/**
 * 定时爬取调度。由 Vercel Cron（vercel.json 里每日 04:00 UTC）按 Bearer 密钥调用：
 * 扫一遍所有被监控站点，按各自档位的周期判断是否到点，到点就跑一次全站爬取。
 *
 * 鉴权和 selfcheck 一样：没配 CRON_SECRET 直接 503；配了就比 Bearer。
 * 批次 trigger 记为 cron，和手动触发区分开。
 *
 * 函数整体留 240s 预算（maxDuration 300s），超时前不再排新站点，剩余的留到下一轮。
 */
import { NextResponse } from 'next/server';
import { listAllSites, type SiteRow } from '@/lib/sites';
import { limitsFor, CREDITS_PER_CRAWL } from '@/lib/limits';
import { runCrawl } from '@/lib/crawl';
import { spendCredits } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const DAY_MS = 24 * 60 * 60 * 1000;
const FUNCTION_BUDGET_MS = 240_000;

function dueFor(site: SiteRow, now: number): boolean {
  const last = site.lastCrawledAt ? new Date(site.lastCrawledAt).getTime() : null;
  if (last == null) return true;
  const interval = site.schedule === 'daily' ? DAY_MS : 7 * DAY_MS;
  return now - last >= interval;
}

export async function GET(req: Request) {
  const secret = (process.env.CRON_SECRET ?? '').trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, code: 'not-configured', error: 'Set CRON_SECRET before exposing this route.' },
      { status: 503 }
    );
  }
  if (req.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, code: 'unauthorized' }, { status: 401 });
  }

  const started = Date.now();
  const sites = await listAllSites();
  const now = Date.now();
  const due = sites.filter((site) => dueFor(site, now));

  const results: { host: string; ok: boolean; error?: string; skipped?: boolean }[] = [];
  let stoppedEarly = false;

  // 串行跑：避免一次 cron 把出站连接和对方站点一起打爆；单批预算 120s，顺序可控。
  for (const site of due) {
    if (Date.now() - started > FUNCTION_BUDGET_MS) {
      results.push({ host: site.host, ok: false, skipped: true, error: 'skipped: function budget' });
      stoppedEarly = true;
      continue;
    }

    const limits = limitsFor(site.plan);

    const spend = await spendCredits(site.email, CREDITS_PER_CRAWL);
    if (!spend.ok) {
      results.push({
        host: site.host,
        ok: false,
        skipped: spend.code === 'insufficient',
        error:
          spend.code === 'insufficient'
            ? `insufficient credits (need ${CREDITS_PER_CRAWL})`
            : `credits charge failed: ${spend.code}`,
      });
      continue;
    }

    const outcome = await runCrawl({
      email: site.email,
      siteId: site.id,
      host: site.host,
      startUrl: site.url,
      maxPages: limits.maxPages,
      trigger: 'cron',
    });
    results.push({ host: site.host, ok: outcome.ok, error: outcome.ok ? undefined : outcome.error });
  }

  return NextResponse.json(
    {
      ok: true,
      checkedAt: new Date().toISOString(),
      sites: sites.length,
      due: due.length,
      ran: results.filter((entry) => entry.ok).length,
      failed: results.filter((entry) => !entry.ok && !entry.skipped).length,
      skipped: results.filter((entry) => entry.skipped).length,
      stoppedEarly,
      results,
      tookMs: Date.now() - started,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
