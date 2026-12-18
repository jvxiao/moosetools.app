'use client';

import { useEffect, useMemo, useState } from 'react';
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

type CatId = 'seo' | 'a11y' | 'links' | 'security' | 'schema';
type SevId = 'high' | 'medium' | 'low';

const CATEGORIES: { id: CatId; label: string; hint: string }[] = [
  { id: 'seo', label: 'SEO & Metadata', hint: 'Titles, descriptions, canonicals, indexability, headings' },
  { id: 'a11y', label: 'Accessibility', hint: 'Alt text and markup readability' },
  { id: 'links', label: 'Links & Indexability', hint: 'Broken links and redirect chains' },
  { id: 'security', label: 'Security & Status', hint: 'Unreachable pages and insecure resources' },
  { id: 'schema', label: 'Structured data', hint: 'Valid JSON-LD and rich results' },
];

const CATEGORY_BY_ID: Record<string, CatId> = {
  title: 'seo',
  'meta-description': 'seo',
  canonical: 'seo',
  noindex: 'seo',
  'heading-structure': 'seo',
  'image-alt': 'a11y',
  'internal-404': 'links',
  'redirect-chain': 'links',
  'mixed-content': 'security',
  'page-status': 'security',
  'structured-data': 'schema',
};

const SEVERITY_META: Record<SevId, { label: string }> = {
  high: { label: 'High' },
  medium: { label: 'Medium' },
  low: { label: 'Low' },
};

const SEVERITY_ORDER: Record<SevId, number> = { high: 0, medium: 1, low: 2 };

type FlatIssue = {
  key: string;
  pageUrl: string;
  pageScore: number;
  pageError: string | null;
  issue: Issue;
  cat: CatId;
};

function categoryOf(issueId: string): CatId {
  return CATEGORY_BY_ID[issueId] ?? 'seo';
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

function formatDateTime(value: string | null): string {
  if (!value) return '—';
  return new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function ReportView({ crawlId }: { crawlId: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [cat, setCat] = useState<CatId | 'all'>('all');
  const [sev, setSev] = useState<SevId | 'all'>('all');
  const [pageUrl, setPageUrl] = useState<string>('all');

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

  const flats = useMemo<FlatIssue[]>(() => {
    if (state.phase !== 'ready') return [];
    const out: FlatIssue[] = [];
    for (const page of state.pages) {
      for (const issue of page.issues) {
        out.push({
          key: `${page.url}::${issue.id}::${issue.label}`,
          pageUrl: page.url,
          pageScore: page.score,
          pageError: page.error,
          issue,
          cat: categoryOf(issue.id),
        });
      }
    }
    return out;
  }, [state]);

  const perCat = useMemo(() => {
    const map = new Map<CatId, FlatIssue[]>();
    for (const cat of CATEGORIES) map.set(cat.id, []);
    for (const flat of flats) map.get(flat.cat)?.push(flat);
    return map;
  }, [flats]);

  const perSev = useMemo(() => {
    const counts: Record<SevId, number> = { high: 0, medium: 0, low: 0 };
    for (const flat of flats) {
      const s = flat.issue.severity as SevId;
      if (counts[s] != null) counts[s] += 1;
    }
    return counts;
  }, [flats]);

  const filtered = useMemo(
    () =>
      flats.filter(
        (flat) =>
          (cat === 'all' || flat.cat === cat) &&
          (sev === 'all' || flat.issue.severity === sev) &&
          (pageUrl === 'all' || flat.pageUrl === pageUrl)
      ),
    [flats, cat, sev, pageUrl]
  );

  const filteredGroups = useMemo(() => {
    if (cat !== 'all') {
      const meta = CATEGORIES.find((entry) => entry.id === cat);
      return meta ? [{ meta, issues: filtered }] : [];
    }
    return CATEGORIES.map((meta) => ({ meta, issues: perCat.get(meta.id) ?? [] })).filter(
      (group) => group.issues.length > 0
    );
  }, [cat, filtered, perCat]);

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
  const totalIssues = flats.length;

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

      <section className="rpt__cats" aria-label="Issue categories">
        {CATEGORIES.map((entry) => {
          const issues = perCat.get(entry.id) ?? [];
          const high = issues.filter((flat) => flat.issue.severity === 'high').length;
          const medium = issues.filter((flat) => flat.issue.severity === 'medium').length;
          const low = issues.filter((flat) => flat.issue.severity === 'low').length;
          const active = cat === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              className={`rpt__cat rpt__cat--${entry.id}${active ? ' rpt__cat--active' : ''}`}
              onClick={() => setCat(active ? 'all' : entry.id)}
            >
              <span className="rpt__cat-top">
                <span className="rpt__cat-dot" aria-hidden="true" />
                <span className="rpt__cat-label">{entry.label}</span>
              </span>
              <span className="rpt__cat-count">{issues.length}</span>
              <span className="rpt__cat-breakdown">
                {high} high · {medium} medium · {low} low
              </span>
            </button>
          );
        })}
      </section>

      {totalIssues > 0 && (
        <div className="rpt__filters">
          <div className="rpt__chips" role="group" aria-label="Filter by severity">
            <button
              type="button"
              className={`rpt__chip${sev === 'all' ? ' rpt__chip--active' : ''}`}
              onClick={() => setSev('all')}
            >
              All <span className="rpt__chip-count">{totalIssues}</span>
            </button>
            {(Object.keys(SEVERITY_META) as SevId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`rpt__chip rpt__chip--${id}${sev === id ? ' rpt__chip--active' : ''}`}
                onClick={() => setSev(sev === id ? 'all' : id)}
              >
                {SEVERITY_META[id].label} <span className="rpt__chip-count">{perSev[id]}</span>
              </button>
            ))}
          </div>

          <label className="rpt__select">
            <span className="rpt__select-label">Page</span>
            <select value={pageUrl} onChange={(event) => setPageUrl(event.target.value)}>
              <option value="all">All pages</option>
              {[...pages]
                .sort((a, b) => a.score - b.score)
                .map((page) => (
                  <option key={page.url} value={page.url}>
                    {hostOf(page.url)} ({page.issuesCount})
                  </option>
                ))}
            </select>
          </label>
        </div>
      )}

      {totalIssues === 0 ? (
        <div className="dashboard__empty">
          <p>No issues found on these pages. Nice work.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="dashboard__empty">
          <p>No issues match the current filters.</p>
        </div>
      ) : (
        <div className="rpt__groups">
          {filteredGroups.map((group) => (
            <section className="rpt__group" key={group.meta.id}>
              <header className="rpt__group-head">
                <span className={`rpt__group-dot rpt__cat--${group.meta.id}`} aria-hidden="true" />
                <h2 className="rpt__group-title">{group.meta.label}</h2>
                <span className="rpt__group-count">{group.issues.length}</span>
                <span className="rpt__group-hint">{group.meta.hint}</span>
              </header>
              <ul className="rpt__issues">
                {group.issues
                  .slice()
                  .sort(
                    (a, b) =>
                      (SEVERITY_ORDER[a.issue.severity as SevId] ?? 9) -
                      (SEVERITY_ORDER[b.issue.severity as SevId] ?? 9)
                  )
                  .map((flat) => (
                    <li className="rpt__row" key={flat.key}>
                      <span className={`sev sev--${flat.issue.severity}`}>
                        {SEVERITY_META[flat.issue.severity as SevId]?.label ?? flat.issue.severity}
                      </span>
                      <div className="rpt__row-main">
                        <strong>{flat.issue.label}</strong>
                        <p>{flat.issue.detail}</p>
                        <span className="rpt__row-url mono">{flat.pageUrl}</span>
                      </div>
                      <span className={`rpt__row-cat rpt__cat--${flat.cat}`}>{group.meta.label}</span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <section className="rpt__pages" aria-label="Pages by URL">
        <header className="rpt__group-head">
          <h2 className="rpt__group-title">Pages by URL</h2>
          <span className="rpt__group-count">{pages.length}</span>
          <span className="rpt__group-hint">Select a page to filter the issues above</span>
        </header>
        <ul className="rpt__page-list">
          {[...pages]
            .sort((a, b) => a.score - b.score)
            .map((page) => {
              const active = pageUrl === page.url;
              return (
                <li key={page.id || page.url}>
                  <button
                    type="button"
                    className={`rpt__page${active ? ' rpt__page--active' : ''}`}
                    onClick={() => setPageUrl(active ? 'all' : page.url)}
                  >
                    <span className={`dashboard__score dashboard__score--${gradeClass(page.grade)}`}>
                      {page.error ? '—' : page.score}
                    </span>
                    <span className="rpt__page-main">
                      <span className="rpt__page-url mono">{page.url}</span>
                      <span className="rpt__page-meta">
                        {page.error ? (
                          page.error
                        ) : (
                          <>
                            {page.issuesCount} issues · {page.high} high · {page.medium} medium · {page.low} low ·{' '}
                            {page.ms} ms
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
        </ul>
      </section>
    </div>
  );
}
