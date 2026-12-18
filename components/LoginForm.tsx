'use client';

import { useState } from 'react';
import { track } from '@/lib/analytics';

type Phase = 'idle' | 'sending' | 'sent' | 'error';

const ERROR_COPY: Record<string, string> = {
  invalid: 'That sign-in link is not valid. Request a fresh one below.',
  disabled: 'Sign-in is not switched on in this environment yet.',
  error: 'We could not complete the sign-in. Try again, or write to support@moosetools.app.',
};

export function LoginForm({ error }: { error?: string }) {
  const [email, setEmail] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState(error && ERROR_COPY[error] ? ERROR_COPY[error] : '');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (phase === 'sending') return;
    setPhase('sending');
    setMessage('');

    try {
      const res = await fetch('/api/auth/magic', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;

      if (res.ok && payload?.ok) {
        setPhase('sent');
        track('auth_magic_sent');
        return;
      }

      setPhase('error');
      setMessage(payload?.error ?? 'That did not go through. Try again in a moment.');
    } catch {
      setPhase('error');
      setMessage('Could not reach the server. Check your connection and try again.');
    }
  }

  return (
    <div className="login">
      {phase === 'sent' ? (
        <p className="login__done" role="status">
          Check your inbox. We emailed you a sign-in link — it expires in 15 minutes. Opening it
          signs you in, and creates your account if this is your first time.
        </p>
      ) : (
        <form className="login__form" onSubmit={submit} noValidate>
          <label className="sr-only" htmlFor="login-email">
            Email address
          </label>
          <input
            id="login-email"
            className="login__input"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@studio.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <button className="btn btn--primary" type="submit" disabled={phase === 'sending'}>
            {phase === 'sending' ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </form>
      )}

      {phase === 'error' && message && (
        <p className="login__error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}
