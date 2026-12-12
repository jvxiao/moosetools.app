import { NextResponse } from 'next/server';
import { restBase, restKey } from '@/lib/db';
import { mailConfigured, sendMail } from '@/lib/mail';
import { verifyToken } from '@/lib/token';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * 确认链接的落点。GET 进来，改一行 confirmed_at，然后 302 到 /confirmed/。
 *
 * 为什么是 302 而不是直接返回 HTML：这一页不需要设计，需要的是一句人话和返回站内的路。
 * 自己做一小段 HTML 也能行，但那样它就脱离了全站样式，邮件里点进来的第一屏会像钓鱼站。
 *
 * 失败也 302：区分「token 错」和「没有这个邮箱」对攻击者有用，对用户没用。
 */
async function confirm(email: string | null, token: string | null): Promise<string> {
  if (!email || !token) return '/confirmed/?state=invalid';
  if (!verifyToken(email, token)) return '/confirmed/?state=invalid';
  if (!restBase() || !restKey()) return '/confirmed/?state=disabled';

  const base = `${restBase()}/rest/v1/moose_subscribers`;
  const headers = {
    apikey: restKey(),
    authorization: `Bearer ${restKey()}`,
    'content-type': 'application/json',
  };

  try {
    // 只写还没确认过的行：重复点同一个链接不该把时间刷新一遍，
    // 否则「确认时间」记录的是最后一次点击，不是一个有意义的事实。
    const res = await fetch(
      `${base}?email=eq.${encodeURIComponent(email)}&confirmed_at=is.null`,
      {
        method: 'PATCH',
        headers: { ...headers, prefer: 'return=representation' },
        body: JSON.stringify({ confirmed_at: new Date().toISOString() }),
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!res.ok) {
      console.error('[confirm] patch rejected', res.status);
      return '/confirmed/?state=error';
    }

    const rows = (await res.json().catch(() => [])) as unknown;
    const updated = Array.isArray(rows) ? rows.length > 0 : false;

    // 没更新到行有两种可能：已经确认过（重复点击，正常），或者这个地址根本没订阅过。
    // 分不清就会对着一封伪造的链接说「你已在名单里」。
    if (!updated) {
      const exists = await fetch(
        `${base}?email=eq.${encodeURIComponent(email)}&select=email,confirmed_at&limit=1`,
        { headers, signal: AbortSignal.timeout(6000) }
      );
      if (!exists.ok) return '/confirmed/?state=error';
      const found = (await exists.json().catch(() => [])) as unknown;
      // 地址在表里就算成立：要么已经确认过（重复点击），要么刚才那次 PATCH 被过滤条件挡掉了。
      // 真正该报无效的，是表里根本没有这个地址。
      if (!Array.isArray(found) || found.length === 0) return '/confirmed/?state=invalid';
      return '/confirmed/?state=ok';
    }

    if (mailConfigured()) {
      // 自动回信：确认之后把「你说过会发的那封信」立刻发出去，
      // 否则用户点完确认看不到任何结果，会以为是假的。
      await sendMail({
        to: email,
        subject: 'You are on the list',
        replyTo: 'support@moosetools.app',
        text: [
          'Confirmed. You will get one message when scheduled crawls open — not before, and not about anything else.',
          '',
          'Until then, the free checks are open: https://moosetools.app/site-audit/',
          '',
          'To leave: reply with "remove" and the address is deleted within 30 days.',
          '',
          '— MooseTools',
        ].join('\n'),
      });
    }

    return '/confirmed/?state=ok';
  } catch (error) {
    console.error('[confirm] failed', (error as Error).message);
    return '/confirmed/?state=error';
  }
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const email = params.get('e');
  const token = params.get('t');
  const target = await confirm(email, token);
  return NextResponse.redirect(new URL(target, req.url), 302);
}