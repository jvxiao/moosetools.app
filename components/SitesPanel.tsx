'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type Crawl = {
  id: string;
  siteId: string | null;
  host: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'done' | 'failed';
  pageCount: number;
  averageScore: number | null;
  grade: string | null;
  trigger: string;
};

type Site = {
  id: string;
  host: string;
  url: string;
  plan: string;
  schedule: string;
  lastCrawledAt: string | null;
  createdAt: string;
  lastCrawl: Crawl | null;
};

type PanelState =
  | { phase: 'loading' }
  | { phase: 'pro-required' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; sites: Site[] };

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

export function SitesPanel() {
  const router = useRouter();
  const [state, setState] = useState<PanelState>({ phase: 'loading' });
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/sites', { cache: 'no-store' });
    if (res.status === 401) {
      router.push('/login/');
      return;
    }
    if (res.status === 402) {
      setState({ phase: 'pro-required' });
      return;
    }
    const body = (await res.json().catch(() => ({ ok: false }))) as {
      ok: boolean;
      sites?: Site[];
      error?: string;
    };
    if (!body.ok) {
      setState({ phase: 'error', message: body.error ?? 'Could not load sites.' });
      return;
    }
    setState({ phase: 'ready', sites: body.sites ?? [] });
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function addSite(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setBusy('add');
    try {
      const res = await fetch('/api/sites', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const body = (await res.json().catch(() => ({ ok: false }))) as { ok: boolean; error?: string };
      if (!body.ok) {
        setNotice(body.error ?? 'Could not add the site.');
        return;
      }
      setUrl('');
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function runCrawl(site: Site) {
    setNotice(null);
    setBusy(site.id);
    try {
      const res = await fetch('/api/crawls', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ siteId: site.id }),
      });
      const body = (await res.json().catch(() => ({ ok: false }))) as {
        ok: boolean;
        error?: string;
        crawl?: { id: string };
      };
      if (!body.ok || !body.crawl) {
        setNotice(body.error ?? 'The crawl did not start.');
        return;
      }
      router.push(`/reports/${body.crawl.id}`);
    } finally {
      setBusy(null);
    }
  }

  async function removeSite(site: Site) {
    setNotice(null);
    setBusy(site.id);
    try {
      const res = await fetch('/api/sites', {
        method: 'DELETE',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ host: site.host }),
      });
      if (!res.ok) {
        setNotice('Could not remove the site.');
        return;
      }
      await load();
    } finally {
      setBusy(null);
    }
  }

  if (state.phase === 'loading') {
    return (
      <div className="dashboard__empty">
        <p>Loading your monitored sites…</p>
      </div>
    );
  }

  if (state.phase === 'pro-required') {
    return (
      <div className="dashboard__empty">
        <p>Site monitoring and scheduled crawls are part of a paid plan.</p>
        <Link className="btn btn--primary btn--sm" href="/pricing/">
          See plans
        </Link>
      </div>
    );
  }

  if (state.phase === 'error') {
    return (
      <div className="dashboard__empty">
        <p>{state.message}</p>
        <button className="btn btn--ghost btn--sm" onClick={load}>
          Retry
        </button>
      </div>
    );
  }

  const { sites } = state;

  return (
    <div className="sites-panel">
      <form className="sites-panel__form" onSubmit={addSite}>
        <input
          type="url"
          required
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="yourclient.com/services"
          aria-label="Site URL"
        />
        <button className="btn btn--primary btn--sm" type="submit" disabled={busy === 'add'}>
          {busy === 'add' ? 'Adding…' : 'Add site'}
        </button>
      </form>

      {notice && <p className="sites-panel__notice">{notice}</p>}

      {sites.length === 0 ? (
        <div className="dashboard__empty">
          <p>No monitored sites yet. Add one to run a full-site crawl and compare it against the next one.</p>
        </div>
      ) : (
        <ul className="dashboard__list">
          {sites.map((site) => {
            const last = site.lastCrawl;
            return (
              <li className="dashboard__row" key={site.id}>
                <div className="dashboard__row-main">
                  <span className="dashboard__row-host">{site.host}</span>
                  <span className="dashboard__row-url mono">{site.url}</span>
                  <span className="dashboard__row-date">
                    Last crawl: {formatDateTime(last?.finishedAt ?? site.lastCrawledAt)} ·{' '}
                    {site.schedule === 'daily' ? 'Daily' : 'Weekly'} re-run
                  </span>
                </div>

                <div className="dashboard__row-meta">
                  {last && last.averageScore != null && (
                    <span className={`dashboard__score dashboard__score--${gradeClass(last.grade)}`}>
                      {last.averageScore}
                      {last.grade && <span className="dashboard__score-grade">{last.grade}</span>}
                    </span>
                  )}
                  {last && <span className="dashboard__row-issues">{last.pageCount} pages</span>}
                </div>

                <div className="dashboard__row-actions">
                  {last && (
                    <Link className="btn btn--ghost btn--sm" href={`/reports/${last.id}`}>
                      Report
                    </Link>
                  )}
                  <button
                    className="btn btn--ghost btn--sm"
                    onClick={() => runCrawl(site)}
                    disabled={busy === site.id}
                  >
                    {busy === site.id ? 'Crawling…' : 'Run crawl'}
                  </button>
                  <button
                    className="btn btn--ghost btn--sm"
                    onClick={() => removeSite(site)}
                    disabled={busy === site.id}
                  >
                    Remove
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
