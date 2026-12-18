/**
 * 批次结果导出 CSV。零依赖：自己做引号转义，不引 csv 库。
 * 归属校验与详情接口一致；Agency 档位才有 CSV 导出，免费 / Solo 返回 402。
 */
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getCrawl, listCrawlPages } from '@/lib/sites';
import { planAtLeast } from '@/lib/limits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

function toCsv(rows: { url: string; status: number; score: number; grade: string; issuesCount: number; high: number; medium: number; low: number; ms: number; error: string | null; issues: string }[]): string {
  const header = ['URL', 'Status', 'Score', 'Grade', 'Issues', 'High', 'Medium', 'Low', 'Ms', 'Error', 'Issues detail'];
  const lines = [header.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [row.url, row.status, row.score, row.grade, row.issuesCount, row.high, row.medium, row.low, row.ms, row.error ?? '', row.issues]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ ok: false, code: 'unauthorized', error: 'Sign in first.' }, { status: 401 });
  }
  if (!planAtLeast(session.user.plan, 'agency')) {
    return NextResponse.json(
      { ok: false, code: 'pro-required', error: 'CSV export is available on the Agency plan.' },
      { status: 402 }
    );
  }

  const crawl = await getCrawl(id);
  if (!crawl) {
    return NextResponse.json({ ok: false, code: 'not-found', error: 'That crawl does not exist.' }, { status: 404 });
  }
  if (crawl.email !== session.email) {
    return NextResponse.json({ ok: false, code: 'forbidden', error: 'Not your crawl.' }, { status: 403 });
  }

  const pages = await listCrawlPages(id);
  const rows = pages.map((page) => ({
    url: page.url,
    status: page.status,
    score: page.score,
    grade: page.grade,
    issuesCount: page.issuesCount,
    high: page.high,
    medium: page.medium,
    low: page.low,
    ms: page.ms,
    error: page.error,
    issues: page.issues.map((issue) => `[${issue.severity}] ${issue.label}: ${issue.detail}`).join(' | '),
  }));

  const csv = toCsv(rows);
  const filename = `moosetools-${crawl.host.replace(/[^a-z0-9.-]/gi, '-')}-${crawl.startedAt.slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}
