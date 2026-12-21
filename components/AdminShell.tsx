'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { AdminStats, AdminUser } from '@/lib/admin';
import { DashHeader } from './DashHeader';
import { LogoutButton } from './LogoutButton';
import { useBodyClass } from './useBodyClass';

type SectionId = 'overview' | 'users';

const SECTIONS: Array<{ id: SectionId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'users', label: 'Users' },
];

const PLAN_LABEL: Record<string, string> = { free: 'Free', solo: 'Solo', agency: 'Agency' };

type Props = {
  stats: AdminStats;
  initialUsers: AdminUser[];
  initialTotal: number;
  viewer: string;
  ok: boolean;
};

function formatDay(value: string): string {
  return new Date(`${value}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

/** 固定用 UTC 出日期：服务端和浏览器算出同一个字符串，不会 hydration 不一致。 */
function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function barHeight(value: number, max: number): string {
  if (max <= 0 || value <= 0) return '0%';
  return `${Math.max(6, Math.round((value / max) * 100))}%`;
}

export function AdminShell({ stats, initialUsers, initialTotal, viewer, ok }: Props) {
  useBodyClass('dashboard-mode');

  const [section, setSection] = useState<SectionId>('overview');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [total, setTotal] = useState(initialTotal);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ email: string; value: string } | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const maxSignups = useMemo(() => Math.max(1, ...stats.signups.map((day) => day.count)), [stats.signups]);
  const maxChecks = useMemo(() => Math.max(1, ...stats.checksByDay.map((day) => day.count)), [stats.checksByDay]);

  function go(next: SectionId) {
    setSection(next);
    setDrawerOpen(false);
  }

  async function patch(email: string, body: Record<string, unknown>) {
    setBusy(email);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, ...body }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; user?: AdminUser; error?: string }
        | null;
      if (!res.ok || !data?.ok || !data.user) {
        setNotice({ kind: 'err', text: data?.error ?? 'Update failed.' });
        return;
      }
      const updated = data.user;
      setUsers((prev) =>
        prev.map((row) =>
          row.email === email
            ? {
                ...row,
                plan: updated.plan,
                credits: updated.credits,
                confirmedAt: updated.confirmedAt,
                isAdmin: updated.isAdmin,
              }
            : row
        )
      );
      setNotice({ kind: 'ok', text: `${email} updated.` });
    } catch {
      setNotice({ kind: 'err', text: 'Network error. Try again.' });
    } finally {
      setBusy(null);
    }
  }

  async function runSearch(event: React.FormEvent) {
    event.preventDefault();
    setBusy('__search');
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users?q=${encodeURIComponent(query.trim())}`, { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; users?: AdminUser[]; total?: number; error?: string }
        | null;
      if (!res.ok || !data?.ok || !data.users) {
        setNotice({ kind: 'err', text: data?.error ?? 'Search failed.' });
        return;
      }
      setUsers(data.users);
      setTotal(data.total ?? data.users.length);
    } catch {
      setNotice({ kind: 'err', text: 'Network error. Try again.' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <DashHeader />
      <div className="container dash">
        <button
          type="button"
          className="dash__topbar"
          aria-label="Open menu"
          onClick={() => setDrawerOpen(true)}
        >
          <span className="dash__topbar-title">Admin</span>
          <span className="dash__burger" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </button>

        {drawerOpen && <span className="dash__scrim" onClick={() => setDrawerOpen(false)} />}

        <aside className={`dash__aside${drawerOpen ? ' dash__aside--open' : ''}`}>
          <span className="dash__nav-group">Admin</span>
          <nav className="dash__nav" aria-label="Admin sections">
            {SECTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dash__nav-item${section === item.id ? ' dash__nav-item--active' : ''}`}
                onClick={() => go(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <nav className="dash__nav dash__nav--account" aria-label="Account">
            <Link className="dash__nav-item" href="/dashboard/">
              Back to dashboard
            </Link>
            <span className="dash__nav-note">{viewer}</span>
            <LogoutButton />
          </nav>
        </aside>

        <div className="dash__content">
          {notice && (
            <p className={`admin__notice admin__notice--${notice.kind}`} role="status">
              {notice.text}
            </p>
          )}

          {!ok && (
            <p className="admin__notice admin__notice--err">
              Database not configured in this environment. Numbers below are empty.
            </p>
          )}

          {section === 'overview' && (
            <>
              <div className="account__grid">
                <div className="account__card">
                  <span className="account__label">Accounts</span>
                  <span className="account__value">{stats.users.total}</span>
                  <span className="account__hint">
                    +{stats.users.new7} this week · +{stats.users.new30} in 30 days
                  </span>
                </div>
                <div className="account__card">
                  <span className="account__label">Confirmed</span>
                  <span className="account__value">{stats.users.confirmed}</span>
                  <span className="account__hint">{stats.users.pending} waiting on email confirmation</span>
                </div>
                <div className="account__card">
                  <span className="account__label">Page checks</span>
                  <span className="account__value">{stats.checks.total}</span>
                  <span className="account__hint">
                    {stats.checks.last24} in 24h · {stats.checks.last7} in 7d
                  </span>
                </div>
                <div className="account__card">
                  <span className="account__label">Crawls</span>
                  <span className="account__value">{stats.crawls.total}</span>
                  <span className="account__hint">
                    {stats.crawls.last7} this week · {stats.crawls.failed7} failed · {stats.crawls.pages} pages total
                  </span>
                </div>
                <div className="account__card">
                  <span className="account__label">Watched sites</span>
                  <span className="account__value">{stats.sites}</span>
                  <span className="account__hint">{stats.subscribers} newsletter subscribers</span>
                </div>
                <div className="account__card">
                  <span className="account__label">Credits outstanding</span>
                  <span className="account__value">{stats.users.credits}</span>
                  <span className="account__hint">
                    Avg page score {stats.checks.avgScore ?? '—'} · {stats.shares} shared reports
                  </span>
                </div>
              </div>

              <div className="admin__panel">
                <div className="admin__panel-head">
                  <h2 className="h2">Last 14 days</h2>
                  <div className="admin__legend">
                    <span className="admin__legend-item">
                      <i className="admin__dot admin__dot--users" /> Signups
                    </span>
                    <span className="admin__legend-item">
                      <i className="admin__dot admin__dot--checks" /> Page checks
                    </span>
                  </div>
                </div>
                <div className="admin__chart" role="img" aria-label="Daily signups and page checks, last 14 days">
                  {stats.signups.map((day, index) => {
                    const checks = stats.checksByDay[index]?.count ?? 0;
                    return (
                      <div className="admin__chart-col" key={day.date}>
                        <div className="admin__chart-bars">
                          <span
                            className="admin__bar admin__bar--users"
                            style={{ height: barHeight(day.count, maxSignups) }}
                            title={`${day.count} signups · ${formatDay(day.date)}`}
                          />
                          <span
                            className="admin__bar admin__bar--checks"
                            style={{ height: barHeight(checks, maxChecks) }}
                            title={`${checks} checks · ${formatDay(day.date)}`}
                          />
                        </div>
                        <span className="admin__chart-label">{index % 2 === 0 ? formatDay(day.date) : ''}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="admin__split">
                <div className="admin__panel">
                  <div className="admin__panel-head">
                    <h2 className="h2">Plan mix</h2>
                  </div>
                  <ul className="admin__bars">
                    {(['free', 'solo', 'agency'] as const).map((plan) => {
                      const count = stats.users.byPlan[plan] ?? 0;
                      const share = stats.users.total > 0 ? Math.round((count / stats.users.total) * 100) : 0;
                      return (
                        <li className="admin__bar-row" key={plan}>
                          <span className="admin__bar-label">{PLAN_LABEL[plan]}</span>
                          <span className="admin__bar-track">
                            <span className={`admin__bar-fill admin__bar-fill--${plan}`} style={{ width: `${share}%` }} />
                          </span>
                          <span className="admin__bar-value">
                            {count}
                            <span className="admin__bar-pct">{share}%</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="admin__panel">
                  <div className="admin__panel-head">
                    <h2 className="h2">Busiest hosts</h2>
                  </div>
                  {stats.topHosts.length === 0 ? (
                    <p className="admin__empty">No page checks recorded yet.</p>
                  ) : (
                    <ul className="admin__bars">
                      {stats.topHosts.map((host) => (
                        <li className="admin__bar-row" key={host.host}>
                          <span className="admin__bar-label mono">{host.host}</span>
                          <span className="admin__bar-track">
                            <span
                              className="admin__bar-fill admin__bar-fill--moss"
                              style={{ width: `${Math.round((host.checks / stats.topHosts[0].checks) * 100)}%` }}
                            />
                          </span>
                          <span className="admin__bar-value">
                            {host.checks}
                            <span className="admin__bar-pct">{host.avgScore ?? '—'} avg</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="admin__panel">
                <div className="admin__panel-head">
                  <h2 className="h2">Newest accounts</h2>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('users')}>
                    Manage users
                  </button>
                </div>
                {users.length === 0 ? (
                  <p className="admin__empty">No accounts yet.</p>
                ) : (
                  <ul className="dashboard__list">
                    {users.slice(0, 5).map((user) => (
                      <li className="dashboard__row" key={user.email}>
                        <div className="dashboard__row-main">
                          <span className="dashboard__row-host">{user.email}</span>
                          <span className="dashboard__row-date">
                            {PLAN_LABEL[user.plan] ?? user.plan} · {user.credits} credits · joined {formatDate(user.createdAt)}
                          </span>
                        </div>
                        <div className="dashboard__row-meta">
                          <span className={`admin__badge ${user.confirmedAt ? 'admin__badge--ok' : 'admin__badge--warn'}`}>
                            {user.confirmedAt ? 'Confirmed' : 'Pending'}
                          </span>
                        </div>
                        <div className="dashboard__row-actions">
                          <span className="dashboard__row-date">{user.checks} checks</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}

          {section === 'users' && (
            <div className="admin__panel">
              <div className="admin__panel-head admin__panel-head--wrap">
                <h2 className="h2">
                  Users <span className="admin__count">{total}</span>
                </h2>
                <form className="admin__search" onSubmit={runSearch}>
                  <input
                    className="admin__input"
                    type="search"
                    placeholder="Search by email"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  <button className="btn btn--ghost btn--sm" type="submit" disabled={busy === '__search'}>
                    {busy === '__search' ? 'Searching…' : 'Search'}
                  </button>
                </form>
              </div>

              {users.length === 0 ? (
                <p className="admin__empty">No accounts match that search.</p>
              ) : (
                <div className="admin__table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Account</th>
                        <th scope="col">Plan</th>
                        <th scope="col">Credits</th>
                        <th scope="col">Status</th>
                        <th scope="col">Activity</th>
                        <th scope="col">Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((user) => {
                        const rowBusy = busy === user.email;
                        const self = user.email === viewer.toLowerCase();
                        return (
                          <tr key={user.email} className={rowBusy ? 'admin-table__row--busy' : undefined}>
                            <td>
                              <span className="admin-table__email">{user.email}</span>
                              <span className="admin-table__sub">
                                {user.isAdmin ? 'Admin' : 'Customer'}
                                {self ? ' · you' : ''}
                              </span>
                            </td>
                            <td>
                              <select
                                className="admin__select"
                                value={user.plan}
                                disabled={rowBusy}
                                onChange={(event) => patch(user.email, { plan: event.target.value })}
                                aria-label={`Plan for ${user.email}`}
                              >
                                <option value="free">Free</option>
                                <option value="solo">Solo</option>
                                <option value="agency">Agency</option>
                              </select>
                            </td>
                            <td>
                              <div className="admin__credits">
                                <button
                                  type="button"
                                  className="admin__step"
                                  disabled={rowBusy || user.credits < 5}
                                  onClick={() => patch(user.email, { addCredits: -5 })}
                                  aria-label={`Remove 5 credits from ${user.email}`}
                                >
                                  −5
                                </button>
                                {editing?.email === user.email ? (
                                  <form
                                    className="admin__credits-edit"
                                    onSubmit={(event) => {
                                      event.preventDefault();
                                      const next = Number(editing.value);
                                      if (!Number.isFinite(next) || next < 0) {
                                        setNotice({ kind: 'err', text: 'Credits must be zero or more.' });
                                        return;
                                      }
                                      patch(user.email, { credits: next });
                                      setEditing(null);
                                    }}
                                  >
                                    <input
                                      className="admin__input admin__input--tight"
                                      type="number"
                                      min={0}
                                      step={1}
                                      autoFocus
                                      value={editing.value}
                                      onChange={(event) => setEditing({ email: user.email, value: event.target.value })}
                                      onBlur={() => setEditing(null)}
                                    />
                                  </form>
                                ) : (
                                  <button
                                    type="button"
                                    className="admin__credits-value"
                                    onClick={() => setEditing({ email: user.email, value: String(user.credits) })}
                                    title="Click to set an exact balance"
                                  >
                                    {user.credits}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="admin__step"
                                  disabled={rowBusy}
                                  onClick={() => patch(user.email, { addCredits: 5 })}
                                  aria-label={`Add 5 credits to ${user.email}`}
                                >
                                  +5
                                </button>
                              </div>
                            </td>
                            <td>
                              <span className={`admin__badge ${user.confirmedAt ? 'admin__badge--ok' : 'admin__badge--warn'}`}>
                                {user.confirmedAt ? 'Confirmed' : 'Pending'}
                              </span>
                              {!user.confirmedAt && (
                                <button
                                  type="button"
                                  className="admin__link"
                                  disabled={rowBusy}
                                  onClick={() => patch(user.email, { confirm: true })}
                                >
                                  Confirm
                                </button>
                              )}
                            </td>
                            <td>
                              <span className="admin-table__sub">
                                {user.checks} checks · {user.sites} sites
                              </span>
                              <span className="admin-table__sub">
                                Last {formatDate(user.lastCheckAt)} · Login {formatDate(user.lastLoginAt)}
                              </span>
                            </td>
                            <td>
                              <span className="admin-table__sub">{formatDate(user.createdAt)}</span>
                              {!self && (
                                <button
                                  type="button"
                                  className="admin__link"
                                  disabled={rowBusy}
                                  onClick={() => patch(user.email, { admin: !user.isAdmin })}
                                >
                                  {user.isAdmin ? 'Revoke admin' : 'Make admin'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="admin__footnote">
                Showing {users.length} of {total}. Plan changes also update the schedule of sites already being watched.
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}