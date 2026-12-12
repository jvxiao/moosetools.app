'use client';

import { useState } from 'react';
import { track } from '@/lib/analytics';

type Phase = 'idle' | 'sending' | 'done' | 'error';

type Props = {
  /** 埋点用：这份表单出现在哪儿 */
  context: 'report' | 'shared' | 'pricing';
  /** 顺手记下用户是在查哪个站 */
  checkedUrl?: string;
};

const COPY: Record<Props['context'], { eyebrow: string; title: string; body: string }> = {
  report: {
    eyebrow: 'Not open yet',
    title: 'The weekly crawl opens to the first 50 sites',
    body: 'Leave an email and you get one message when it does — no list, no drip, no newsletter.',
  },
  shared: {
    eyebrow: 'Not open yet',
    title: 'Want this every week, without asking',
    body: 'The scheduled crawl re-runs on its own and emails a PDF with your name on it. Leave an email and you get one message when it opens.',
  },
  pricing: {
    eyebrow: 'Before checkout exists',
    title: 'Only want to know when the crawler ships?',
    body: 'One email when scheduled crawls go live. No pricing updates, no launch thread, no follow-ups.',
  },
};

export function SubscribeForm({ context, checkedUrl }: Props) {
  const [email, setEmail] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const copy = COPY[context];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (phase === 'sending') return;
    setPhase('sending');
    track('subscribe_submitted', { context });

    try {
      const res = await fetch('/api/subscribe/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, context, url: checkedUrl ?? '', company: '' }),
      });
      const payload = (await res.json()) as { ok?: boolean; pending?: boolean; error?: string };

      if (res.ok && payload.ok) {
        setPhase('done');
        setPending(Boolean(payload.pending));
        track('subscribe_ok', { context });
        return;
      }

      setPhase('error');
      setMessage(payload.error ?? 'That did not go through. Try again in a moment.');
    } catch {
      setPhase('error');
      setMessage('Could not reach the server. Check your connection and try again.');
    }
  }

  return (
    <div className={`subscribe subscribe--${context}`}>
      <div className="subscribe__copy">
        <span className="eyebrow">{copy.eyebrow}</span>
        <h3 className="subscribe__title">{copy.title}</h3>
        <p className="subscribe__body">{copy.body}</p>
      </div>

      {phase === 'done' ? (
        <p className="subscribe__done" role="status">
          {pending
            ? 'One more step: open the link in the email we just sent, and you are on the list.'
            : 'Got it. One email, when there is something worth sending.'}
        </p>
      ) : (
        <form className="subscribe__form" onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor={`subscribe-${context}`}>
            Email address
          </label>
          <input
            id={`subscribe-${context}`}
            className="subscribe__input"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@studio.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          {/* 蜜罐：真实用户看不到，填了就是机器人 */}
          <input
            className="sr-only"
            type="text"
            name="company"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
          <button className="btn btn--primary" type="submit" disabled={phase === 'sending'}>
            {phase === 'sending' ? 'Sending…' : 'Tell me'}
          </button>
        </form>
      )}

      {phase === 'error' && (
        <p className="subscribe__error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}