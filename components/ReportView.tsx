'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type Issue = { id: string; label: string; severity: string; detail: string };

type Page = {
  id: string;
  url: string;
  status: number;
  score: number;
  grade: string;
  issuesCount: number;
  high: number;
  medium: number;
  low: number;
  issues: Issue[];
  worst: string[];
  ms: number;
  error: string | null;
};

type Crawl = {
  id: string;
  host: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'done' | 'failed';
  pageCount: number;
  averageScore: number | null;
  grade: string | null;
  trigger: string;
};

type PageDiff = {
  url: string;
  previousScore: number | null;
  currentScore: number | null;
  scoreDelta: number | null;
  status: 'added' | 'removed' | 'changed' | 'unchanged';
  fixed: Issue[];
  new: Issue[];
  still: Issue[];
};

type Diff = {
  hasPrevious: boolean;
  previousStartedAt: string | null;
  currentStartedAt: string | null;
  scoreDelta: number | null;
  pagesImproved: number;
  pagesRegressed: number;
  pagesUnchanged: number;
  pagesAdded: number;
  pagesRemoved: number;
  newIssues: number;
  fixedIssues: number;
  stillIssues: number;
  pages: PageDiff[];
};

type State =
  | { phase: 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; crawl: Crawl; pages: Page[]; diff: Diff | null };

const SEVERITY_TEXT: Record<string, string> = { high: 'High', medium: 'Medium', low: 'Low' };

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

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

export function ReportView({ crawlId }: { crawlId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ phase: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [detailRes, diffRes] = await Promise.all([
        fetch(`/api/crawls/${crawlId}`, { cache: 'no-store' }),
        fetch(`/api/crawls/${crawlId}/diff`, { cache: 'no-store' }),
      ]);
      if (detailRes.status === 401) {
        router.push('/login/');
        return;
      }
      if (!detailRes.ok) {
        const body = (await detailRes.json().catch(() => ({ error: 'Could not load this report.' }))) as {
          error?: string;
        };
        if (!cancelled) setState({ phase: 'error', message: body.error ?? 'Could not load this report.' });
        return;
      }
      const detail = (await detailRes.json()) as { crawl: Crawl; pages: Page[] };
      const diffBody = (await diffRes.json().catch(() => ({ diff: null }))) as { diff?: Diff | null };
      if (!cancelled) {
        setState({ phase: 'ready', crawl: detail.crawl, pages: detail.pages, diff: diffBody.diff ?? null });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [crawlId, router]);

  if (state.phase === 'loading') {
    return <div className="dashboard__empty"><p>Loading report…</p></div>;
  }

  if (state.phase === 'error') {
    return (
      <div className="dashboard__empty">
        <p>{state.message}</p>
        <Link className="btn btn--ghost btn--sm" href="/dashboard/">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const { crawl, pages, diff } = state;
  const delta = diff?.scoreDelta;

  return (
    <div className="report">
      <div className="report__head">
        <div>
          <span className="eyebrow">Crawl report</span>
          <h1 className="account__title">{crawl.host}</h1>
          <p className="report__meta">
            {formatDateTime(crawl.finishedAt ?? crawl.startedAt)} · {crawl.pageCount} pages · Trigger:{' '}
            {crawl.trigger === 'cron' ? 'Scheduled' : 'Manual'}
          </p>
        </div>
        <div className={`report__score report__score--${gradeClass(crawl.grade)}`}>
          {crawl.averageScore ?? '—'}
          {crawl.grade && <span className="dashboard__score-grade">{crawl.grade}</span>}
        </div>
      </div>

      {diff?.hasPrevious && (
        <div className="report__diff">
          <div className="report__diff-item">
            <span className="report__diff-label">Score vs last crawl</span>
            <span className={`report__diff-value ${delta == null ? '' : delta > 0 ? 'good' : delta < 0 ? 'broken' : ''}`}>
              {delta == null ? '—' : delta > 0 ? `+${delta}` : delta}
            </span>
          </div>
          <div className="report__diff-item">
            <span className="report__diff-label">Improved pages</span>
            <span className="report__diff-value">{diff.pagesImproved}</span>
          </div>
          <div className="report__diff-item">
            <span className="report__diff-label">Regressed pages</span>
            <span className="report__diff-value">{diff.pagesRegressed}</span>
          </div>
          <div className="report__diff-item">
            <span className="report__diff-label">New issues</span>
            <span className="report__diff-value broken">{diff.newIssues}</span>
          </div>
          <div className="report__diff-item">
            <span className="report__diff-label">Fixed issues</span>
            <span className="report__diff-value good">{diff.fixedIssues}</span>
          </div>
          <p className="report__diff-hint">Compared against {formatDateTime(diff.previousStartedAt)}.</p>
        </div>
      )}

      <div className="report__actions">
        <button className="btn btn--primary btn--sm" onClick={() => window.print()}>
          Print / save PDF
        </button>
        <Link className="btn btn--ghost btn--sm" href={`/api/crawls/${crawl.id}/export`}>
          Export CSV (Agency)
        </Link>
        <Link className="btn btn--ghost btn--sm" href="/dashboard/">
          Back to dashboard
        </Link>
      </div>

      <ul className="report__pages">
        {pages.map((page) => (
          <li className={`issue issue--${page.error ? 'low' : 'medium'}`} key={page.id || page.url}>
            <summary className="issue__summary">
              <span className={`sev sev--${page.error ? 'low' : page.score >= 90 ? 'low' : page.score >= 70 ? 'medium' : 'high'}`}>
                {page.score}
              </span>
              <span className="issue__label">{page.url}</span>
              <span className="issue__detail">
                {page.error ? page.error : `${page.issuesCount} issues · ${page.ms} ms`}
              </span>
            </summary>
            {page.issues.length > 0 && (
              <div className="issue__body">
                {page.issues.map((issue) => (
                  <div className="report__issue" key={issue.id}>
                    <span className={`sev sev--${issue.severity}`}>{SEVERITY_TEXT[issue.severity] ?? issue.severity}</span>
                    <div>
                      <strong>{issue.label}</strong>
                      <p>{issue.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
