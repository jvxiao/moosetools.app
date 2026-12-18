/**
 * 爬取批次：手动触发一次全站爬取，或列出当前账户的历史批次。
 * 触发前校验站点归属与档位页数上限；批次结果再按 /api/crawls/[id] 取详情。
 */
import { NextResponse } from 'next/server';
import { getSession, type Session } from '@/lib/session';
import { isPro, limitsFor, CREDITS_PER_CRAWL } from '@/lib/limits';
import { listCrawls, listSites, type SiteRow } from '@/lib/sites';
import { runCrawl } from '@/lib/crawl';
import { spendCredits } from '@/lib/users';
import { checkQuota, cleanup } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

async function requirePro(): Promise<{ session: Session } | { error: NextResponse }> {
  const session = await getSession();
  if (!session) {
    return {
      error: NextResponse.json({ ok: false, code: 'unauthorized', error: 'Sign in first.' }, { status: 401 }),
    };
  }
  if (!isPro(session.user.plan)) {
    return {
      error: NextResponse.json(
        {
          ok: false,
          code: 'pro-required',
          error: 'Scheduled and on-demand crawls are part of a paid plan.',
        },
        { status: 402 }
      ),
    };
  }
  return { session };
}

export async function GET(req: Request) {
  cleanup();
  const guard = await requirePro();
  if ('error' in guard) return guard.error;
  const { session } = guard;

  const siteId = new URL(req.url).searchParams.get('siteId');
  const result = await listCrawls(session.email, { siteId: siteId ?? undefined, limit: 30 });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: 'Could not load crawl history.' },
      { status: result.code === 'not-configured' ? 503 : 502 }
    );
  }
  return NextResponse.json({ ok: true, crawls: result.data }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(req: Request) {
  cleanup();
  const guard = await requirePro();
  if ('error' in guard) return guard.error;
  const { session } = guard;

  const quota = await checkQuota(req, 'sample');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  let siteId: string | null = null;
  try {
    const body = (await req.json()) as { siteId?: string };
    siteId = body?.siteId ?? null;
  } catch {
    siteId = null;
  }
  if (!siteId) {
    return NextResponse.json({ ok: false, code: 'missing-site', error: 'Pass siteId.' }, { status: 400 });
  }

  const sitesResult = await listSites(session.email);
  if (!sitesResult.ok) {
    return NextResponse.json(
      { ok: false, code: sitesResult.code, error: 'Could not load your sites.' },
      { status: sitesResult.code === 'not-configured' ? 503 : 502 }
    );
  }
  const site = sitesResult.data.find((entry: SiteRow) => entry.id === siteId);
  if (!site) {
    return NextResponse.json({ ok: false, code: 'not-found', error: 'That site is not on your list.' }, { status: 404 });
  }

  const limits = limitsFor(session.user.plan);

  const spend = await spendCredits(session.email, CREDITS_PER_CRAWL);
  if (!spend.ok) {
    if (spend.code === 'insufficient') {
      return NextResponse.json(
        {
          ok: false,
          code: 'insufficient-credits',
          error: `A crawl costs ${CREDITS_PER_CRAWL} credits and your balance is lower.`,
        },
        { status: 402 }
      );
    }
    return NextResponse.json(
      { ok: false, code: spend.code, error: 'Could not charge credits for this crawl.' },
      { status: spend.code === 'not-configured' ? 503 : 502 }
    );
  }

  const outcome = await runCrawl({
    email: session.email,
    siteId: site.id,
    host: site.host,
    startUrl: site.url,
    maxPages: limits.maxPages,
    trigger: 'manual',
  });

  if (!outcome.ok) {
    return NextResponse.json(
      { ok: false, code: outcome.code, error: outcome.error },
      { status: outcome.code === 'invalid-url' ? 400 : 502 }
    );
  }

  return NextResponse.json(
    { ok: true, crawl: outcome.crawl, pages: outcome.pages },
    { headers: { 'cache-control': 'no-store' } }
  );
}
