/**
 * 历史保留清理。由 Vercel Cron（vercel.json）按 Bearer 密钥调用：
 * 按档位保留天数删掉过期的检查记录与爬取批次（分页结果随级联删除）。
 *
 * 鉴权和 /api/cron/crawls 一致：没配 CRON_SECRET 直接 503；配了就比 Bearer。
 * 清理是批量 DELETE，单账户串行，函数预算给足 60s 即可。
 */
import { NextResponse } from 'next/server';
import { pruneExpiredHistory } from '@/lib/retention';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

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
  const result = await pruneExpiredHistory();

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: 'Retention cleanup failed.' },
      { status: result.code === 'not-configured' ? 503 : 502, headers: { 'cache-control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      ranAt: new Date().toISOString(),
      users: result.users,
      prunedChecks: result.checks,
      prunedCrawls: result.crawls,
      tookMs: Date.now() - started,
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}
