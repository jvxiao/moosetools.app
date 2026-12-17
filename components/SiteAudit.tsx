'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { AuditResult } from '@/lib/audit';
import type { Issue, Severity } from '@/lib/rules';
import { track } from '@/lib/analytics';
import { encodeSnapshot, snapshotFromResult } from '@/lib/share';
import { SubscribeForm } from '@/components/SubscribeForm';
import { CheckLinks } from '@/components/CheckLinks';

type State =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'done'; result: AuditResult }
  | { phase: 'error'; message: string; code: string };

const ORDER: Severity[] = ['high', 'medium', 'low'];

const SEVERITY_TEXT: Record<Severity, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

function IssueRow({ issue }: { issue: Issue }) {
  return (
    <details className={`issue issue--${issue.severity}`}>
      <summary className="issue__summary">
        <span className={`sev sev--${issue.severity}`}>{SEVERITY_TEXT[issue.severity]}</span>
        <span className="issue__label">{issue.label}</span>
        <span className="issue__detail">{issue.detail}</span>
        <span className="issue__toggle" aria-hidden="true" />
      </summary>
      <div className="issue__body">
        <div>
          <span className="issue__kicker">Why it matters</span>
          <p>{issue.why}</p>
        </div>
        <div>
          <span className="issue__kicker">How to fix</span>
          <p>{issue.fix}</p>
        </div>
        {issue.examples && issue.examples.length > 0 && (
          <div>
            <span className="issue__kicker">Examples</span>
            <ul className="issue__examples">
              {issue.examples.map((example) => (
                <li key={example}>
                  <code>{example}</code>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}

export function SiteAudit() {
  const [url, setUrl] = useState('');
  const [state, setState] = useState<State>({ phase: 'idle' });
  const [shareState, setShareState] = useState<'idle' | 'making' | 'copied' | 'manual'>('idle');
  const [shareUrl, setShareUrl] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const started = useRef(false);

  const run = useCallback(async (target: string) => {
    if (!target.trim()) {
      inputRef.current?.focus();
      return;
    }
    setState({ phase: 'loading' });
    setShareState('idle');
    setShareUrl('');
    track('check_started');
    try {
      const res = await fetch('/api/check', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const payload = (await res.json()) as
        | AuditResult
        | { ok: false; error: string; code: string };

      if (!res.ok || !('ok' in payload) || payload.ok !== true) {
        const failed = payload as { error?: string; code?: string };
        setState({
          phase: 'error',
          message: failed.error ?? 'The check failed.',
          code: failed.code ?? 'unknown',
        });
        track('check_failed', { code: failed.code ?? 'unknown' });
        return;
      }

      setState({ phase: 'done', result: payload });
      track('check_completed', {
        score: payload.score,
        grade: payload.grade,
        issues: payload.issues.length,
      });
      window.history.replaceState(null, '', `?url=${encodeURIComponent(target)}`);
    } catch {
      setState({
        phase: 'error',
        message: 'Could not reach the checker. Check your connection and try again.',
        code: 'network',
      });
      track('check_failed', { code: 'network' });
    }
  }, []);

  // 支持 /site-audit/?url=example.com 直接出结果，方便从其他页面和内链跳过来
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const param = new URLSearchParams(window.location.search).get('url');
    if (param) {
      setUrl(param);
      void run(param);
    }
  }, [run]);

  const result = state.phase === 'done' ? state.result : null;

  const share = useCallback(async () => {
    if (!result) return;
    setShareState('making');
    const snapshot = snapshotFromResult(result);

    // 优先短链：快照存库，链接只有 /r/xxxxxxxx，聊天软件不会截断。
    // 接口不可用（未配数据库、限流、网络抖动）时退回 ?d= 长链，分享不中断。
    let link = '';
    let isShort = false;
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ snapshot }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => null)) as { id?: string; url?: string } | null;
        if (data?.id && data.url) {
          link = `${window.location.origin}${data.url}`;
          isShort = true;
        }
      }
    } catch {
      // 落到长链
    }

    if (!link) {
      try {
        const encoded = await encodeSnapshot(snapshot);
        link = `${window.location.origin}/r/?d=${encoded}`;
      } catch {
        setShareState('manual');
        return;
      }
    }

    setShareUrl(link);

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(link);
        setShareState('copied');
        track('share_copied', { grade: result.grade, kind: isShort ? 'short' : 'long' });
        window.setTimeout(() => setShareState('idle'), 2600);
        return;
      } catch {
        // 剪贴板被拒时退回手动复制
      }
    }

    setShareState('manual');
  }, [result]);

  return (
    <div className="audit">
      <form
        className="audit__form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(url);
        }}
      >
        <label className="sr-only" htmlFor="audit-url">
          Page URL
        </label>
        <input
          id="audit-url"
          ref={inputRef}
          className="audit__input"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="yourclient.com/services"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button className="btn btn--primary" type="submit" disabled={state.phase === 'loading'}>
          {state.phase === 'loading' ? 'Checking…' : 'Check this page'}
        </button>
      </form>

      <p className="audit__note">
        No signup, no account. 30 checks an hour from one connection; the whole site on a schedule
        is what the paid plan adds.
      </p>

      {state.phase === 'loading' && (
        <div className="audit__loading">
          <span className="audit__spinner" aria-hidden="true" />
          Fetching the page and probing internal links…
        </div>
      )}

      {state.phase === 'error' && (
        <div className="tool-error">
          <strong>{state.code}</strong> — {state.message}
        </div>
      )}

      {result && (
        <>
          <div className="report">
          <div className="report__head">
            <div>
              <span className="eyebrow">Result</span>
              <h2 className="report__host">{result.host}</h2>
              <p className="report__meta">
                HTTP {result.status} · {Math.round(result.bytes / 1024)} KB ·{' '}
                {result.ms} ms · checked{' '}
                {new Date(result.fetchedAt).toLocaleString('en-US', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
            </div>

            <div className={`score score--${result.grade.toLowerCase().replace(' ', '-')}`}>
              <span className="score__num">{result.score}</span>
              <span className="score__grade">{result.grade}</span>
            </div>
          </div>

          <div className="report__counts">
            <span>
              <b>{result.counts.high}</b> high
            </span>
            <span>
              <b>{result.counts.medium}</b> medium
            </span>
            <span>
              <b>{result.counts.low}</b> low
            </span>
            <span className="report__counts-note">
              Score = 100 − 2.2 × severity weight, max 3 hits per rule
            </span>
          </div>

          <dl className="report__facts">
            <div>
              <dt>Title</dt>
              <dd>{result.summary.title ?? <em>none</em>}</dd>
            </div>
            <div>
              <dt>Canonical</dt>
              <dd className="mono">{result.summary.canonical ?? '—'}</dd>
            </div>
            <div>
              <dt>H1</dt>
              <dd>{result.summary.h1.length ? result.summary.h1.join(' · ') : <em>none</em>}</dd>
            </div>
            <div>
              <dt>Crawled</dt>
              <dd>
                1 page · {result.summary.linksChecked} internal links ·{' '}
                {result.summary.images} images · {result.summary.words} words
              </dd>
            </div>
          </dl>

          {result.issues.length === 0 ? (
            <div className="report__clean">
              <strong>Nothing to fix.</strong> This page passed every check — title, description,
              one H1, a canonical URL, indexable, alt text on images, internal links, redirects,
              mixed content and structured data.
            </div>
          ) : (
            ORDER.map((severity) => {
              const group = result.issues.filter((issue) => issue.severity === severity);
              if (group.length === 0) return null;
              return (
                <section className="report__group" key={severity}>
                  <h3 className="report__group-title">
                    {SEVERITY_TEXT[severity]} <span>{group.length}</span>
                  </h3>
                  {group.map((issue) => (
                    <IssueRow issue={issue} key={`${issue.id}-${issue.label}`} />
                  ))}
                </section>
              );
            })
          )}

          <div className="report__share">
            <button
              className="btn btn--ghost btn--sm"
              type="button"
              onClick={() => void share()}
              disabled={shareState === 'making'}
            >
              {shareState === 'copied'
                ? 'Link copied'
                : shareState === 'making'
                  ? 'Building link…'
                  : 'Copy link to this result'}
            </button>
            <p className="report__share-note">
              The short link stores this snapshot so it stays easy to paste into chat or email. If
              the share service is unavailable, a long link carries the report inside the URL
              instead.
            </p>
            {shareState === 'manual' && (
              <input
                className="report__share-input mono"
                readOnly
                value={shareUrl}
                aria-label="Shareable result link"
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
          </div>

          <div className="report__foot">
            <p>
              This is one page. A ten-page sample is free too, and the paid plan crawls the whole
              site on a schedule and emails a white-label PDF.
            </p>
            <div className="report__foot-actions">
              <Link className="btn btn--ghost btn--sm" href={`/sample/?url=${encodeURIComponent(result.host)}`}>
                Scan 10 pages of this site
              </Link>
              <a className="btn btn--ghost btn--sm" href="/pricing/">
                What the full crawl adds →
              </a>
            </div>
          </div>

          {result.quota && (
            <p className={`quota${result.quota.remaining <= 5 ? ' quota--low' : ''}`}>
              {result.quota.remaining === 0
                ? `That was the last of ${result.quota.limit} checks this hour. The counter resets on the hour.`
                : `${result.quota.remaining} of ${result.quota.limit} checks left this hour.`}
            </p>
          )}
        </div>

          <CheckLinks target={result.host} />
          <SubscribeForm context="report" checkedUrl={result.finalUrl} />
        </>
      )}
    </div>
  );
}