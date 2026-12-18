import Link from 'next/link';
import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Email confirmation',
  description: 'Whether the confirmation link worked.',
  path: '/confirmed/',
  noindex: true,
});

/**
 * 确认链接的落地页。四种状态，每一种都说清楚下一步做什么。
 * 不写「确认失败」这种让人重试的措辞：token 错就是链接坏了，再点也没用。
 */
const STATES = {
  ok: {
    eyebrow: 'Confirmed',
    title: 'You are on the list',
    body: 'One message when scheduled crawls open, and nothing else. If it never arrives, check the spam folder once — Resend sends from a real domain, but new senders get filtered.',
    action: { href: '/site-audit/', label: 'Run a free check while you wait' },
  },
  account: {
    eyebrow: 'Confirmed',
    title: 'Your account is ready',
    body: 'Email confirmed. You can sign in to the dashboard now.',
    action: { href: '/login/', label: 'Sign in' },
  },
  invalid: {
    eyebrow: 'Link not recognised',
    title: 'That confirmation link is not valid',
    body: 'The link may have been truncated by your mail client, or it belongs to an address that was never submitted. Enter the address again and a fresh link will be sent.',
    action: { href: '/pricing/', label: 'Submit the address again' },
  },
  error: {
    eyebrow: 'Something broke',
    title: 'We could not record the confirmation',
    body: 'The database did not accept the update. Nothing is lost — try the link once more, or write to support and it will be done by hand.',
    action: { href: '/site-audit/', label: 'Back to the checks' },
  },
  disabled: {
    eyebrow: 'Not configured',
    title: 'Confirmation is switched off on this deployment',
    body: 'The list is stored but no mail is sent from this environment. On the live site this link works.',
    action: { href: '/', label: 'Back home' },
  },
} as const;

type State = keyof typeof STATES;

export default async function ConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const { state } = await searchParams;
  const key: State = state && state in STATES ? (state as State) : 'invalid';
  const copy = STATES[key];
  return (
    <section className="section">
      <div className="container">
        <div className="confirm">
          <span className="eyebrow">{copy.eyebrow}</span>
          <h1 className="confirm__title">{copy.title}</h1>
          <p className="confirm__body">{copy.body}</p>
          <Link href={copy.action.href} className="btn btn--primary">
            {copy.action.label}
          </Link>
        </div>
      </div>
    </section>
  );
}