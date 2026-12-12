/**
 * 发信。唯一的出口，和 track() 一样：换供应商只改这里。
 *
 * 现在只接 Resend，因为它一个 POST 就能发一封纯文本信，没有 SDK、没有模板系统。
 * 没配 RESEND_API_KEY 时 mailConfigured() 返回 false，调用方据此决定走不走双确认——
 * 而不是「配了但发不出去」，那会让所有订阅都卡在待确认状态里。
 *
 * 发信失败不能让用户白填一次邮箱：调用方拿到 ok:false 就退回单确认，并且记日志。
 */
const ENDPOINT = 'https://api.resend.com/emails';

export function mailConfigured(): boolean {
  return Boolean((process.env.RESEND_API_KEY ?? '').trim() && (process.env.MAIL_FROM ?? '').trim());
}

type Mail = { to: string; subject: string; text: string; replyTo?: string };

export async function sendMail(mail: Mail): Promise<{ ok: boolean; error?: string }> {
  const key = (process.env.RESEND_API_KEY ?? '').trim();
  const from = (process.env.MAIL_FROM ?? '').trim();
  if (!key || !from) return { ok: false, error: 'not-configured' };

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        reply_to: mail.replyTo,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('[mail] rejected', res.status, detail.slice(0, 200));
      return { ok: false, error: `http-${res.status}` };
    }

    return { ok: true };
  } catch (error) {
    const err = error as Error;
    console.error('[mail] failed', err.name, err.message);
    return { ok: false, error: err.name === 'TimeoutError' ? 'timeout' : 'network' };
  }
}