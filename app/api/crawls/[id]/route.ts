/**
 * 单个爬取批次详情：批次汇总 + 每页结果。归属校验：批次 email 必须等于会话邮箱。
 */
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getCrawl, listCrawlPages } from '@/lib/sites';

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

  const pages = await listCrawlPages(id);
  return NextResponse.json(
    { ok: true, crawl, pages },
    { headers: { 'cache-control': 'no-store' } }
  );
}
