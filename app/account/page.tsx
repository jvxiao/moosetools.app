import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { findUserByEmail } from '@/lib/users';
import { LogoutButton } from '@/components/LogoutButton';

export const metadata: Metadata = pageMeta({
  title: 'Your account',
  description: 'Your MooseTools account, plan and credits.',
  path: '/account/',
  noindex: true,
});

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default async function AccountPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value ?? '';
  const email = verifySessionToken(token);
  if (!email) redirect('/login/');

  const user = await findUserByEmail(email);
  if (!user) redirect('/login/?error=error');

  return (
    <section className="section">
      <div className="container container--narrow">
        <span className="eyebrow">Account</span>
        <h1 className="account__title">Hi {user.email}</h1>

        <div className="account__grid">
          <div className="account__card">
            <span className="account__label">Plan</span>
            <span className="account__value">{user.plan === 'free' ? 'Free' : user.plan}</span>
          </div>
          <div className="account__card">
            <span className="account__label">Credits</span>
            <span className="account__value">{user.credits}</span>
            <span className="account__hint">Reserved for scheduled crawls. Single-page checks stay free.</span>
          </div>
          <div className="account__card">
            <span className="account__label">Member since</span>
            <span className="account__value">{formatDate(user.createdAt)}</span>
          </div>
          <div className="account__card">
            <span className="account__label">Last sign-in</span>
            <span className="account__value">{formatDate(user.lastLoginAt)}</span>
          </div>
        </div>

        <div className="account__actions">
          <Link className="btn btn--primary" href="/site-audit/">
            Check a page
          </Link>
          <Link className="btn btn--ghost" href="/sample/">
            Scan 10 pages
          </Link>
          <LogoutButton />
        </div>
      </div>
    </section>
  );
}
