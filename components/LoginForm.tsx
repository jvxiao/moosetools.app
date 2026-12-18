'use client';

import { useState } from 'react';
import Link from 'next/link';
import { track } from '@/lib/analytics';

type Phase = 'idle' | 'sending' | 'error' | 'resent';

const ERROR_COPY: Record<string, string> = {
  invalid: 'Email or password is incorrect.',
  'email-not-confirmed': 'Confirm your email before signing in.',
  disabled: 'Sign-in is not switched on in this environment yet.',
  error: 'We could not sign you in. Try again, or write to support@moosetools.app.',
};

export function LoginForm({ error }: { error?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(error && ERROR_COPY[error] ? ERROR_COPY[error] : '');

  async function resend() {
    if (!email) return;
    setPhase('sending');
    setMessage('');
    try {
      await fetch('/api/auth/resend', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      setPhase('resent');
      setMessage('Another confirmation link has been sent to your inbox.');
    } catch {
      setPhase('error');
      setMessage('Could not resend the link. Check your connection and try again.');
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (phase === 'sending') return;
    setPhase('sending');
    setMessage('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; code?: string }
        | null;

      if (res.ok && payload?.ok) {
        track('auth_login');
        window.location.href = '/dashboard/';
        return;
      }

      setCode(payload?.code ?? 'error');
      setPhase('error');
      setMessage(payload?.error ?? ERROR_COPY[payload?.code ?? 'error'] ?? 'That did not go through. Try again in a moment.');
    } catch {
      setPhase('error');
      setMessage('Could not reach the server. Check your connection and try again.');
    }
  }

  return (
    <div className="auth-card">
      <form className="login__form" onSubmit={submit} noValidate>
        <div className="field">
          <label className="login__label" htmlFor="login-email">
            Email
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
        </div>

        <div className="field">
          <label className="login__label" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            className="login__input"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <button className="btn btn--primary btn--block" type="submit" disabled={phase === 'sending'}>
          {phase === 'sending' ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="login__alt">
        New here? <Link href="/signup/">Create an account</Link>
      </p>

      {phase === 'error' && message && (
        <p className="login__error" role="alert">
          {message}
        </p>
      )}
      {phase === 'error' && code === 'email-not-confirmed' && (
        <button className="login__resend" type="button" onClick={resend}>
          Resend confirmation link
        </button>
      )}
      {phase === 'resent' && message && (
        <p className="login__notice" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
