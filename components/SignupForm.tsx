'use client';

import { useState } from 'react';
import Link from 'next/link';
import { track } from '@/lib/analytics';

type Phase = 'idle' | 'sending' | 'error' | 'sent';

const MIN_PASSWORD = 8;

export function SignupForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (phase === 'sending') return;

    if (password.length < MIN_PASSWORD) {
      setPhase('error');
      setMessage(`Password needs to be at least ${MIN_PASSWORD} characters.`);
      return;
    }
    if (password !== confirm) {
      setPhase('error');
      setMessage('The two passwords do not match.');
      return;
    }

    setPhase('sending');
    setMessage('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string; needsConfirmation?: boolean }
        | null;

      if (res.ok && payload?.ok) {
        track('auth_signup');
        if (payload.needsConfirmation) {
          setPhase('sent');
          setMessage('We sent a confirmation link to your inbox. Confirm it, then sign in.');
          return;
        }
        window.location.href = '/dashboard/';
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
    <div className="auth-card">
      <form className="login__form" onSubmit={submit} noValidate>
        <div className="field">
          <label className="login__label" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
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
          <label className="login__label" htmlFor="signup-password">
            Password
          </label>
          <input
            id="signup-password"
            className="login__input"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder={`At least ${MIN_PASSWORD} characters`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </div>

        <div className="field">
          <label className="login__label" htmlFor="signup-confirm">
            Confirm password
          </label>
          <input
            id="signup-confirm"
            className="login__input"
            type="password"
            name="confirm"
            autoComplete="new-password"
            placeholder="Repeat password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
        </div>

        <button className="btn btn--primary btn--block" type="submit" disabled={phase === 'sending'}>
          {phase === 'sending' ? 'Creating account…' : 'Create account'}
        </button>
      </form>

      <p className="login__alt">
        Already have an account? <Link href="/login/">Sign in</Link>
      </p>

      {phase === 'error' && message && (
        <p className="login__error" role="alert">
          {message}
        </p>
      )}
      {phase === 'sent' && message && (
        <p className="login__notice" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
