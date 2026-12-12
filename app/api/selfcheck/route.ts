/**
 * 每月自查：站点自己的体检报告。
 *
 * 为什么要有这个：清单里「技术侧自查」那五条全靠人记，而人记的事情一定会漏。
 * 上次隐私页的列表塌成一列，是肉眼发现的；如果当时没人看，那个页面会一直那样。
 *
 * 只看三件事，因为这三件是「悄悄坏掉」的：分数跌破 90、站点里有页面回非 200、
 * sitemap 里出现死链（后两件事会让抓取预算白白浪费）。
 *
 * 只在有问题时发信。每月一封「一切正常」的信，两封之后就没人看了。
 * 没配 CRON_SECRET 时直接 503：这个地址能被猜到，不能让它敞开跑——
 * 那等于给了别人一个反复爬我们自己站点的入口。
 */
import { NextResponse } from 'next/server';
import { sampleSite } from '@/lib/sample';
import { mailConfigured, sendMail } from '@/lib/mail';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TARGET = 'https://moosetools.app';
const SITEMAP = `${TARGET}/sitemap.xml`;
const FLOOR = 90;
const REPORT_TO = (process.env.SELFCHECK_TO ?? 'support@moosetools.app').trim();

async function status(url: string): Promise<number> {
  // 少数主机不实现 HEAD，或者对 HEAD 回 405；那就退一次 GET。
  // 网络错误重试一次：这条链路本地抓到过一次抖动，一次抖动不该变成一封「死链」邮件。
  for (let attempt = 0; attempt < 2; attempt += 1) {
    for (const method of ['HEAD', 'GET'] as const) {
      try {
        const res = await fetch(url, {
          method,
          redirect: 'follow',
          signal: AbortSignal.timeout(8000),
          headers: { 'user-agent': 'MooseTools self-check' },
        });
        if (method === 'HEAD' && (res.status === 405 || res.status === 501)) continue;
        // GET 只读响应头，不读 body，避免把整页拉下来
        return res.status;
      } catch {
        if (method === 'GET') break;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return 0;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = [];
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      out[index] = await fn(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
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

  let sitemapUrls: string[] = [];
  for (let attempt = 0; attempt < 3 && sitemapUrls.length === 0; attempt += 1) {
    try {
      const res = await fetch(SITEMAP, { signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const xml = await res.text();
        sitemapUrls = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1]).slice(0, 200);
      }
    } catch (error) {
      console.error('[selfcheck] sitemap unreadable', (error as Error).message);
    }
    if (!sitemapUrls.length) await new Promise((resolve) => setTimeout(resolve, 800));
  }

  const [sample, statuses] = await Promise.all([
    sampleSite(TARGET).catch((error: Error) => {
      console.error('[selfcheck] sample failed', error.message);
      return null;
    }),
    mapLimit(sitemapUrls, 6, status),
  ]);

  // 真的回了 4xx/5xx 才叫死链；状态码 0 是抓不到（DNS、TLS、超时），
// 那是链路问题不是站点问题，只有大面积抓不到才值得报警。
  const dead = sitemapUrls
    .map((url, i) => ({ url, status: statuses[i] }))
    .filter((entry) => entry.status >= 400);
  const unreadable = sitemapUrls
    .map((url, i) => ({ url, status: statuses[i] }))
    .filter((entry) => entry.status === 0);

  // 只有真的回了状态码才算「坏」：超时和预算跳过是网络抖动，
  // 单个页面偶尔超时不该每月发一封假警报——那样的信第三封就没人看了。
  const brokenPages = (sample?.pages ?? []).filter((page) => page.status !== 200 && page.status > 0);
  const unreachable = (sample?.pages ?? []).filter(
    (page) => page.status === 0 && !page.error?.startsWith('skipped')
  );

  const problems: string[] = [];
  if (!sample) problems.push('十页样本扫描没有跑完（超时或抓取失败）。');
  if (sample && sample.average < FLOOR) {
    problems.push(`样本均分 ${sample.average}，低于底线 ${FLOOR}（${sample.grade}）。`);
  }
  if (brokenPages.length) {
    problems.push(
      `${brokenPages.length} 个样本页面回了错误状态：${brokenPages
        .map((page) => `${page.url} (${page.status})`)
        .join('、')}`
    );
  }
  // 一个页面超时是抖动，一半以上抓不到才是站点出事
  if (sample && unreachable.length >= Math.max(3, Math.ceil(sample.scanned / 2))) {
    problems.push(
      `${unreachable.length}/${sample.scanned} 个样本页面完全抓不到，站点可能不可用：${unreachable
        .map((page) => `${page.url} (${page.error ?? 'no response'})`)
        .join('、')}`
    );
  }
  if (dead.length) {
    problems.push(`sitemap 里有 ${dead.length} 条死链：${dead.map((d) => `${d.url} (${d.status})`).join('、')}`);
  }
  if (sitemapUrls.length && unreadable.length >= Math.ceil(sitemapUrls.length / 2)) {
    problems.push(
      `sitemap 里 ${unreadable.length}/${sitemapUrls.length} 条抓不到，站点可能整体不可用。`
    );
  }
  if (!sitemapUrls.length) {
    problems.push('sitemap.xml 读不到或没有 <loc>，抓取入口可能坏了。');
  }

  const summary = {
    ok: problems.length === 0,
    checkedAt: new Date().toISOString(),
    sitemapUrls: sitemapUrls.length,
    average: sample?.average ?? null,
    grade: sample?.grade ?? null,
    scanned: sample?.scanned ?? 0,
    discoveredFrom: sample?.discoveredFrom ?? null,
    brokenPages: brokenPages.length,
    unreachable: unreachable.length,
    deadLinks: dead.length,
    unreadable: unreadable.length,
    problems,
    tookMs: Date.now() - started,
  };

  if (problems.length === 0) {
    return NextResponse.json(summary, { headers: { 'cache-control': 'no-store' } });
  }

  const mailed = mailConfigured()
    ? await sendMail({
        to: REPORT_TO,
        subject: `Moosetools self-check: ${problems.length} problem${problems.length === 1 ? '' : 's'}`,
        text: [
          `Checked ${TARGET} at ${summary.checkedAt}.`,
          '',
          ...problems.map((line, i) => `${i + 1}. ${line}`),
          '',
          `Sitemap URLs: ${summary.sitemapUrls}`,
          `Sample: ${summary.scanned} pages, average ${summary.average ?? '—'} (${summary.grade ?? '—'})`,
          '',
          'Details: https://moosetools.app/site-audit/',
        ].join('\n'),
      })
    : { ok: false, error: 'not-configured' };

  return NextResponse.json(
    { ...summary, mailed: mailed.ok, mailError: mailed.ok ? undefined : mailed.error },
    { status: 200, headers: { 'cache-control': 'no-store' } }
  );
}