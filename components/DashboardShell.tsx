'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { LogoutButton } from './LogoutButton';
import { SitesPanel } from './SitesPanel';
import { DashHeader } from './DashHeader';
import { useBodyClass } from './useBodyClass';
import type { CheckRow } from '@/lib/history';
import type { CrawlRow, SiteRow } from '@/lib/sites';
import { isPro, limitsFor, normalizePlan, CREDITS_PER_CRAWL } from '@/lib/limits';

type SectionId = 'overview' | 'sites' | 'reports' | 'checks' | 'account';

type UserView = {
  email: string;
  plan: string;
  credits: number;
  createdAt: string;
  lastLoginAt: string | null;
};

type DashboardShellProps = {
  user: UserView;
  checks: CheckRow[];
  sites: SiteRow[];
  crawls: CrawlRow[];
  /** 服务端算好再传进来：管理员判定要读 env 兜底，客户端拿不到。 */
  admin?: boolean;
};

const NAV: { id: SectionId; label: string; group: 'Workspace' | 'Account' }[] = [
  { id: 'overview', label: 'Overview', group: 'Workspace' },
  { id: 'sites', label: 'Monitored sites', group: 'Workspace' },
  { id: 'reports', label: 'Crawl reports', group: 'Workspace' },
  { id: 'checks', label: 'Recent checks', group: 'Workspace' },
  { id: 'account', label: 'Account', group: 'Account' },
];

const SECTION_TITLE: Record<SectionId, string> = {
  overview: 'Overview',
  sites: 'Monitored sites',
  reports: 'Crawl reports',
  checks: 'Recent checks',
  account: 'Account',
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatDateTime(value: string | null): string {
  if (!value) return 'Never';
  return new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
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

function planName(plan: string): string {
  const id = normalizePlan(plan);
  return id === 'free' ? 'Free' : id === 'solo' ? 'Solo' : 'Agency';
}

function triggerLabel(trigger: string): string {
  if (trigger === 'manual') return 'Manual';
  if (trigger === 'scheduled' || trigger === 'cron') return 'Scheduled';
  return trigger;
}

export function DashboardShell({ user, checks, sites, crawls, admin = false }: DashboardShellProps) {
  const [section, setSection] = useState<SectionId>('overview');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [siteFilter, setSiteFilter] = useState('');

  // dashboard 内隐藏全站营销导航，换成精简站内栏；离开页面时还原。
  useBodyClass('dashboard-mode');

  const pro = isPro(user.plan);
  const limits = limitsFor(user.plan);

  const latestCrawl = useMemo(() => {
    let best: SiteRow['lastCrawl'] = null;
    for (const site of sites) {
      const crawl = site.lastCrawl;
      if (!crawl) continue;
      if (!best || (crawl.finishedAt ?? '') > (best.finishedAt ?? '')) best = crawl;
    }
    return best;
  }, [sites]);

  const filteredCrawls = useMemo(
    () => crawls.filter((crawl) => !siteFilter || crawl.siteId === siteFilter),
    [crawls, siteFilter]
  );

  function go(next: SectionId) {
    setSection(next);
    setDrawerOpen(false);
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
        <span className="dash__topbar-title">{SECTION_TITLE[section]}</span>
        <span className="dash__burger" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      {drawerOpen && <span className="dash__scrim" onClick={() => setDrawerOpen(false)} />}

      <aside className={`dash__aside${drawerOpen ? ' dash__aside--open' : ''}`}>
        <span className="dash__nav-group">Workspace</span>
        <nav className="dash__nav" aria-label="Dashboard sections">
          {NAV.filter((item) => item.group === 'Workspace').map((item) => (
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
        <nav className="dash__nav dash__nav--account" aria-label="Account section">
          {NAV.filter((item) => item.group === 'Account').map((item) => (
            <button
              key={item.id}
              type="button"
              className={`dash__nav-item${section === item.id ? ' dash__nav-item--active' : ''}`}
              onClick={() => go(item.id)}
            >
              {item.label}
            </button>
          ))}
          {admin && (
            <Link className="dash__nav-item" href="/admin/">
              Admin panel
            </Link>
          )}
        </nav>
      </aside>

      <div className="dash__content">
        {section === 'overview' && (
          <>
            <div className="account__grid">
              <div className="account__card">
                <span className="account__label">Plan</span>
                <span className="account__value">{planName(user.plan)}</span>
              </div>
              <div className="account__card">
                <span className="account__label">Credits</span>
                <span className="account__value">{user.credits}</span>
                <span className="account__hint">{CREDITS_PER_CRAWL} credits per crawl. Single-page checks stay free.</span>
              </div>
              <div className="account__card">
                <span className="account__label">Watched sites</span>
                <span className="account__value">{sites.length}</span>
              </div>
              <div className="account__card">
                <span className="account__label">Latest crawl</span>
                {latestCrawl ? (
                  <>
                    <span className="account__value">{latestCrawl.host}</span>
                    <span className="account__hint">
                      Score {latestCrawl.averageScore ?? '—'} · {latestCrawl.pageCount} pages ·{' '}
                      {formatDateTime(latestCrawl.finishedAt)}
                    </span>
                  </>
                ) : (
                  <span className="account__value">—</span>
                )}
              </div>
            </div>

            <div className="account__actions">
              <Link className="btn btn--primary" href="/site-audit/">
                Check a page
              </Link>
              <Link className="btn btn--ghost" href="/sample/">
                Scan 10 pages
              </Link>
            </div>

            <div className="dashboard__history">
              <div className="dashboard__history-head">
                <h2 className="h2">Recent checks</h2>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('checks')}>
                  View all
                </button>
              </div>
              <ChecksList rows={checks.slice(0, 5)} />
            </div>

            <div className="dashboard__history">
              <div className="dashboard__history-head">
                <h2 className="h2">Monitored sites</h2>
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => go('sites')}>
                  Manage
                </button>
              </div>
              {sites.length === 0 ? (
                <div className="dashboard__empty">
                  <p>No monitored sites yet. Add one to run a full-site crawl and compare it against the next one.</p>
                </div>
              ) : (
                <ul className="dashboard__list">
                  {sites.slice(0, 3).map((site) => {
                    const last = site.lastCrawl;
                    return (
                      <li className="dashboard__row" key={site.id}>
                        <div className="dashboard__row-main">
                          <span className="dashboard__row-host">{site.host}</span>
                          <span className="dashboard__row-url mono">{site.url}</span>
                          <span className="dashboard__row-date">
                            Last crawl: {formatDateTime(last?.finishedAt ?? site.lastCrawledAt)}
                          </span>
                        </div>
                        <div className="dashboard__row-meta">
                          {last && last.averageScore != null && (
                            <span className={`dashboard__score dashboard__score--${gradeClass(last.grade)}`}>
                              {last.averageScore}
                              {last.grade && <span className="dashboard__score-grade">{last.grade}</span>}
                            </span>
                          )}
                        </div>
                        <div className="dashboard__row-actions">
                          {last && (
                            <Link className="btn btn--ghost btn--sm" href={`/reports/${last.id}`}>
                              Report
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>
        )}

        {section === 'sites' && (
          <div className="dashboard__history">
            <div className="dashboard__history-head">
              <h2 className="h2">Monitored sites</h2>
              <Link className="btn btn--ghost btn--sm" href="/pricing/">
                Plans
              </Link>
            </div>
            <SitesPanel />
          </div>
        )}

        {section === 'reports' && (
          <div className="dashboard__history">
            <div className="dashboard__history-head">
              <h2 className="h2">Crawl reports</h2>
              {pro && sites.length > 0 && (
                <label className="dash__filter">
                  <span className="dash__filter-label">Site</span>
                  <select value={siteFilter} onChange={(event) => setSiteFilter(event.target.value)}>
                    <option value="">All sites</option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>
                        {site.host}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {!pro ? (
              <div className="dashboard__empty">
                <p>Full-site crawls, scheduled re-runs and diff reports are part of a paid plan.</p>
                <Link className="btn btn--primary btn--sm" href="/pricing/">
                  See plans
                </Link>
              </div>
            ) : filteredCrawls.length === 0 ? (
              <div className="dashboard__empty">
                <p>No crawl reports yet. Run a full-site crawl from the Monitored sites section.</p>
              </div>
            ) : (
              <ul className="dashboard__list">
                {filteredCrawls.map((crawl) => (
                  <li className="dashboard__row" key={crawl.id}>
                    <div className="dashboard__row-main">
                      <span className="dashboard__row-host">{crawl.host}</span>
                      <span className="dashboard__row-date">
                        {formatDateTime(crawl.finishedAt ?? crawl.startedAt)} · {triggerLabel(crawl.trigger)}
                        {crawl.status === 'running' && ' · Running…'}
                        {crawl.status === 'failed' && ' · Failed'}
                      </span>
                    </div>
                    <div className="dashboard__row-meta">
                      {crawl.averageScore != null && (
                        <span className={`dashboard__score dashboard__score--${gradeClass(crawl.grade)}`}>
                          {crawl.averageScore}
                          {crawl.grade && <span className="dashboard__score-grade">{crawl.grade}</span>}
                        </span>
                      )}
                      <span className="dashboard__row-issues">{crawl.pageCount} pages</span>
                    </div>
                    <div className="dashboard__row-actions">
                      <Link className="btn btn--ghost btn--sm" href={`/reports/${crawl.id}`}>
                        Report
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {section === 'checks' && (
          <div className="dashboard__history">
            <div className="dashboard__history-head">
              <h2 className="h2">Recent checks</h2>
              <Link className="btn btn--ghost btn--sm" href="/site-audit/">
                Check a page
              </Link>
            </div>
            <ChecksList rows={checks} />
          </div>
        )}

        {section === 'account' && (
          <>
            <div className="account__grid">
              <div className="account__card">
                <span className="account__label">Email</span>
                <span className="account__value">{user.email}</span>
              </div>
              <div className="account__card">
                <span className="account__label">Plan</span>
                <span className="account__value">{planName(user.plan)}</span>
              </div>
              <div className="account__card">
                <span className="account__label">Credits</span>
                <span className="account__value">{user.credits}</span>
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
                <h2 className="h2">Plan limits</h2>
                {!pro && (
                  <Link className="btn btn--primary btn--sm" href="/pricing/">
                    Upgrade plan
                  </Link>
                )}
              </div>
              <ul className="dash__limits">
                <li>
                  <span className="dash__limits-label">Monitored sites</span>
                  <span>{limits.maxSites > 0 ? `${limits.maxSites} sites` : '—'}</span>
                </li>
                <li>
                  <span className="dash__limits-label">Pages per crawl</span>
                  <span>{limits.maxPages > 0 ? `up to ${limits.maxPages}` : '—'}</span>
                </li>
                <li>
                  <span className="dash__limits-label">Re-run schedule</span>
                  <span>{limits.maxSites > 0 ? (limits.schedule === 'daily' ? 'Daily' : 'Weekly') : '—'}</span>
                </li>
                <li>
                  <span className="dash__limits-label">History retention</span>
                  <span>{limits.historyDays > 0 ? `${limits.historyDays} days` : '—'}</span>
                </li>
                <li>
                  <span className="dash__limits-label">White-label branding</span>
                  <span>{limits.whiteLabel ? 'Included' : 'Not included'}</span>
                </li>
              </ul>
            </div>

            <div className="account__actions">
              <LogoutButton />
            </div>
          </>
        )}
      </div>
    </div>
    </>
  );
}

function ChecksList({ rows }: { rows: CheckRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="dashboard__empty">
        <p>No checks yet. Run a page check and it will show up here.</p>
        <Link className="btn btn--primary btn--sm" href="/site-audit/">
          Check a page — free
        </Link>
      </div>
    );
  }

  return (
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
            <Link className="btn btn--ghost btn--sm" href={`/site-audit/?url=${encodeURIComponent(row.url)}`}>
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
  );
}
