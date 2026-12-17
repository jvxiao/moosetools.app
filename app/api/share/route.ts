import { NextResponse } from 'next/server';
import { checkQuota, cleanup } from '@/lib/ratelimit';
import { createShare } from '@/lib/shares';
import { isSnapshot } from '@/lib/share';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

/**
 * 把报告快照换成短链 id。前端拿到 /r/<id> 后复制；
 * 任何失败都由前端退回 ?d= 长链，所以这个接口不承担「分享必须成功」的唯一路径。
 */
export async function POST(req: Request) {
  cleanup();

  let body: { snapshot?: unknown };
  try {
    body = (await req.json()) as { snapshot?: unknown };
  } catch {
    return NextResponse.json({ ok: false, code: 'bad-body' }, { status: 400 });
  }

  if (!isSnapshot(body.snapshot)) {
    return NextResponse.json({ ok: false, code: 'bad-snapshot' }, { status: 400 });
  }

  const quota = await checkQuota(req, 'share');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  const saved = await createShare(body.snapshot);
  if (!saved.ok) {
    const status =
      saved.code === 'not-configured'
        ? 503
        : saved.code === 'invalid' || saved.code === 'too-large'
          ? 400
          : 502;
    return NextResponse.json({ ok: false, code: saved.code }, { status });
  }

  return NextResponse.json({ ok: true, id: saved.id, url: `/r/${saved.id}` });
}

export async function GET() {
  return NextResponse.json({ ok: false, code: 'method-not-allowed' }, { status: 405 });
}
