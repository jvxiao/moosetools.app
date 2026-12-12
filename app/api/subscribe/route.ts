import { NextResponse } from 'next/server';
import { checkQuota, cleanup, clientKey } from '@/lib/ratelimit';
import { dbConfigured, hashIp, insertSubscriber } from '@/lib/db';
import { mailConfigured, sendMail } from '@/lib/mail';
import { confirmUrl } from '@/lib/token';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL = 254;

/**
 * 收邮箱这件事没有自建服务，只有一层可替换的落点，按优先级：
 *   1. Supabase（SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY）—— 表 moose_subscribers
 *   2. 任意收 JSON 的 webhook（SUBSCRIBE_WEBHOOK_URL）—— Formspree / Zapier / Apps Script
 *
 * 两个都没配就直接 503。宁可让访客看到「还没接好」并转去写信，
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

  const quota = await checkQuota(req, 'subscribe');
  if (!quota.ok) {
    return NextResponse.json(
      { ok: false, code: 'rate-limited', error: quota.message },
      { status: 429, headers: { 'retry-after': String(quota.retryAfter) } }
    );
  }

  if (!dbConfigured() && !WEBHOOK) {
    return fail(
      503,
      'Email capture is not wired up yet. Write to support@moosetools.app and you will get the same message.',
      'not-configured'
    );
  }

  const context = typeof body.context === 'string' ? body.context.slice(0, 24) : 'unknown';
  const checkedUrl = typeof body.url === 'string' ? body.url.slice(0, 300) : '';

  // 优先写库。写库失败不静默降级到 webhook：那会让同一批线索分散在两个地方，
  // 而且失败原因被掩盖掉。直接报错，让人看得见。
  if (dbConfigured()) {
    const saved = await insertSubscriber({
      email,
      context,
      checkedUrl,
      ipHash: hashIp(clientKey(req)),
    });

    if (saved.ok) {
      console.log('[subscribe] db ok', context, saved.isNew ? 'new' : 'duplicate');

      // 配好发信就走双确认：先发一封带签名链接的信，confirmed_at 等点了链接才写。
      // 没配就退回单确认——承诺「查收邮件」却发不出去，比不发更糟。
      if (mailConfigured()) {
        const origin = new URL(req.url).origin;
        const link = confirmUrl(origin, email);
        const mail = await sendMail({
          to: email,
          subject: 'Confirm your email for MooseTools',
          replyTo: 'support@moosetools.app',
          text: [
            'Someone (hopefully you) asked to be on the MooseTools list.',
            '',
            'One click to confirm:',
            link,
            '',
            'If it was not you, ignore this and nothing else happens. No address is mailed twice.',
            '',
            '— MooseTools',
            'https://moosetools.app',
          ].join('\n'),
        });

        // 邮件发失败仍然算订阅成功（邮箱已经在库里），但不能让前端说「去收信」
        return NextResponse.json({ ok: true, pending: mail.ok });
      }

      return NextResponse.json({ ok: true });
    }

    return fail(
      502,
      'We could not save that. Try again in a moment, or write to support@moosetools.app.',
      'upstream'
    );
  }

  if (!WEBHOOK) {
    return fail(
      503,
      'Email capture is not wired up yet. Write to support@moosetools.app and you will get the same message.',
      'not-configured'
    );
  }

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