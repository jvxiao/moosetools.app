import { NextResponse } from 'next/server';
import { cleanup, clientKey, takeToken } from '@/lib/ratelimit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;

/**
 * 收邮箱这件事没有数据库。上游用一个 webhook 承接：
 *   SUBSCRIBE_WEBHOOK_URL=https://formspree.io/f/xxxxxxx   （免费 50 条/月，5 分钟能开通）
 * 也可以指向 Buttondown、Zapier、Google Apps Script，只要是收 JSON 的 POST。
 *
 * 没配就直接 503。宁可让访客看到「还没接好」并转去写信，
 * 也不要假装成功——那种顺利的假成功会把线索静默吞掉，最坏的一种 bug。
 */
const WEBHOOK = process.env.SUBSCRIBE_WEBHOOK_URL;

type Body = {
  email?: unknown;
  context?: unknown;
  url?: unknown;
  company?: unknown;
};

function fail(status: number, error: string, code: string) {
  return NextResponse.json({ ok: false, code, error }, { status });
}

export async function POST(req: Request) {
  cleanup();

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return fail(400, 'Send a JSON body with an email field.', 'bad-body');
  }

  // 蜜罐：机器人会填，真人看不见。直接回 200，不给它试探的机会
  if (typeof body.company === 'string' && body.company.trim() !== '') {
    return NextResponse.json({ ok: true });
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || email.length > MAX_EMAIL || !EMAIL.test(email)) {
    return fail(400, 'That email address does not look right.', 'bad-email');
  }

  const limit = takeToken(`subscribe:${clientKey(req)}`);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: 'That is a lot of signups from one place. Try again later.' },
      { status: 429, headers: { 'retry-after': String(limit.retryAfter) } }
    );
  }

  if (!WEBHOOK) {
    return fail(
      503,
      'Email capture is not wired up yet. Write to support@moosetools.app and you will get the same message.',
      'not-configured'
    );
  }

  const context = typeof body.context === 'string' ? body.context.slice(0, 24) : 'unknown';
  const checkedUrl = typeof body.url === 'string' ? body.url.slice(0, 300) : '';

  try {
    const res = await fetch(WEBHOOK, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        email,
        context,
        checkedUrl,
        source: 'moosetools.app',
        submittedAt: new Date().toISOString(),
      }),
    });

    if (!res.ok) {
      console.error('[subscribe] upstream rejected', res.status, context);
      return fail(502, 'The list provider did not accept that. Try again, or email us directly.', 'upstream');
    }
  } catch (error) {
    console.error('[subscribe] upstream unreachable', (error as Error).message, context);
    return fail(502, 'Could not reach the list provider. Try again in a moment.', 'upstream');
  }

  console.log('[subscribe] ok', context);
  return NextResponse.json({ ok: true });
}

export async function GET() {
  return fail(405, 'Use POST.', 'method-not-allowed');
}