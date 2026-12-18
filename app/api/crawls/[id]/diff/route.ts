/**
 * 两次爬取之间的变更对比。取当前批次在同站点上的上一次爬取，按 URL 与问题 id 对齐：
 * fixed（上次有这次没了）/ new（这次新出现）/ still（两次都在）。
 */
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getCrawl, listCrawlPages, previousCrawl } from '@/lib/sites';
import { diffCrawls } from '@/lib/diff';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, code: 'unauthorized', error: 'Sign in first.' }, { status: 401 });
  }

  const crawl = await getCrawl(id);
  if (!crawl) {
    return NextResponse.json({ ok: false, code: 'not-found', error: 'That crawl does not exist.' }, { status: 404 });
  }
  if (crawl.email !== session.email) {
    return NextResponse.json({ ok: false, code: 'forbidden', error: 'Not your crawl.' }, { status: 403 });
  }

  const currentPages = await listCrawlPages(id);
  if (!crawl.siteId) {
    return NextResponse.json(
      { ok: true, diff: diffCrawls({ previous: [], current: currentPages, previousStartedAt: null, currentStartedAt: crawl.startedAt, previousAverage: null, currentAverage: crawl.averageScore }) },
      { headers: { 'cache-control': 'no-store' } }
    );
  }

  const previous = await previousCrawl(crawl.siteId, crawl.startedAt);
  const previousPages = previous ? await listCrawlPages(previous.id) : [];

  const diff = diffCrawls({
    previous: previousPages,
    current: currentPages,
    previousStartedAt: previous?.startedAt ?? null,
    currentStartedAt: crawl.startedAt,
    previousAverage: previous?.averageScore ?? null,
    currentAverage: crawl.averageScore,
  });

  return NextResponse.json({ ok: true, diff }, { headers: { 'cache-control': 'no-store' } });
}
