import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { pageMeta } from '@/lib/seo';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { findUserByEmail } from '@/lib/users';
import { listChecks } from '@/lib/history';
import { LogoutButton } from '@/components/LogoutButton';
import { SitesPanel } from '@/components/SitesPanel';

export const metadata: Metadata = pageMeta({
  title: 'Dashboard',
  description: 'Your MooseTools account, recent checks and credits.',
  path: '/dashboard/',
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

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function gradeClass(grade: string | null): string {
  switch (grade) {
    case 'Good':
      return 'good';
    case 'Risky':
      return 'risky';
    case 'Broken':
      return 'broken';
    default:
      return 'needs-work';
  }
}

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const email = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value ?? '');
  if (!email) redirect('/login/');

  const user = await findUserByEmail(email);
  if (!user) redirect('/login/?error=error');

  const history = await listChecks(email, 20);
  const rows = history.ok ? history.rows : [];

  return (
    <section className="section">
      <div className="container container--narrow">
        <span className="eyebrow">Dashboard</span>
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

        <div className="dashboard__history">
          <div className="dashboard__history-head">
            <h2 className="h2">Recent checks</h2>
            <Link className="btn btn--ghost btn--sm" href="/site-audit/">
              Check a page
            </Link>
          </div>

          {rows.length === 0 ? (
            <div className="dashboard__empty">
              <p>No checks yet. Run a page check and it will show up here.</p>
              <Link className="btn btn--primary btn--sm" href="/site-audit/">
                Check a page — free
              </Link>
            </div>
          ) : (
            <ul className="dashboard__list">
              {rows.map((row) => (
                <li className="dashboard__row" key={row.id}>
                  <div className="dashboard__row-main">
                    <span className="dashboard__row-host">{row.host ?? row.url}</span>
                    <span className="dashboard__row-url mono">{row.url}</span>
                    <span className="dashboard__row-date">{formatDateTime(row.createdAt)}</span>
                  </div>

                  <div className="dashboard__row-meta">
                    <span className={`dashboard__score dashboard__score--${gradeClass(row.grade)}`}>
                      {row.score ?? '—'}
                      {row.grade && <span className="dashboard__score-grade">{row.grade}</span>}
                    </span>
                    <span className="dashboard__row-issues">{row.issuesCount} issues</span>
                  </div>

                  <div className="dashboard__row-actions">
                    <Link
                      className="btn btn--ghost btn--sm"
                      href={`/site-audit/?url=${encodeURIComponent(row.url)}`}
                    >
                      Re-check
                    </Link>
                    {row.shareId && (
                      <Link className="btn btn--ghost btn--sm" href={`/r/${row.shareId}`}>
                        Report
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="dashboard__history">
          <div className="dashboard__history-head">
            <h2 className="h2">Monitored sites</h2>
            <Link className="btn btn--ghost btn--sm" href="/pricing/">
              Plans
            </Link>
          </div>
          <SitesPanel />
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
