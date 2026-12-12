'use client';

import { useEffect, useRef, useState } from 'react';
import type { SampleResult } from '@/lib/sample';
import { track } from '@/lib/analytics';
import { SubscribeForm } from '@/components/SubscribeForm';

type State =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'done'; result: SampleResult & { quota?: { remaining: number; limit: number } } }
  | { phase: 'error'; message: string; code: string };

/**
 * 样本扫描的前端。
 *
 * 进度条是假的，但顺序是真的：sitemap → 十页 → 汇总。不写「还剩 3 页」这种进度，
 * 因为并发跑的时候服务端也不知道下一个回来的是哪页。说不知道，比编一个进度诚实。
 */
export function SiteScan() {
  const [url, setUrl] = useState('');
  const [state, setState] = useState<State>({ phase: 'idle' });
  const inputRef = useRef<HTMLInputElement>(null);
  const started = useRef(false);

  async function run(target: string) {
    if (!target.trim()) {
      inputRef.current?.focus();
      return;
    }
    setState({ phase: 'loading' });
    track('sample_started');

    try {
      const res = await fetch('/api/sample/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: target }),
      });
      const payload = (await res.json()) as
        | (SampleResult & { quota?: { remaining: number; limit: number } })
        | { ok: false; error: string; code: string };

      if (!res.ok || !('ok' in payload) || payload.ok !== true) {
        const failed = payload as { error?: string; code?: string };
        setState({
          phase: 'error',
          message: failed.error ?? 'The scan failed.',
          code: failed.code ?? 'unknown',
        });
        track('sample_failed', { code: failed.code ?? 'unknown' });
        return;
      }

      setState({ phase: 'done', result: payload });
      track('sample_completed', {
        pages: payload.scanned,
        average: payload.average,
      });
    } catch {
      setState({
        phase: 'error',
        message: 'Could not reach the scanner. Check your connection and try again.',
        code: 'network',
      });
      track('sample_failed', { code: 'network' });
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const param = new URLSearchParams(window.location.search).get('url');
    if (param) {
      setUrl(param);
      void run(param);
    }
  }, []);

  const result = state.phase === 'done' ? state.result : null;

  return (
    <div className="audit">
      <form
        className="audit__form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(url);
        }}
      >
        <label className="sr-only" htmlFor="scan-url">
          Site URL
        </label>
        <input
          id="scan-url"
          ref={inputRef}
          className="audit__input"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder="yourclient.com"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button className="btn btn--primary" type="submit" disabled={state.phase === 'loading'}>
          {state.phase === 'loading' ? 'Scanning…' : 'Scan 10 pages'}
        </button>
      </form>

      <p className="audit__note">
        Ten pages, chosen from your sitemap. No signup. Five scans an hour. The scheduled crawl of
        the whole site is the paid part.
      </p>

      {state.phase === 'loading' && (
        <div className="audit__loading">
          <span className="audit__spinner" aria-hidden="true" />
          Reading the sitemap, then fetching up to ten pages…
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
                <span className="eyebrow">Sample</span>
                <h2 className="report__host">{result.host}</h2>
                <p className="report__meta">
                  {result.scanned} of {Math.min(result.found, 10)} pages scanned ·{' '}
                  {result.discoveredFrom === 'sitemap' ? 'URLs from sitemap' : 'URLs from homepage links'}{' '}
                  · {(result.tookMs / 1000).toFixed(1)}s
                </p>
              </div>

              <div className={`score score--${result.grade.toLowerCase().replace(' ', '-')}`}>
                <span className="score__num">{result.average}</span>
                <span className="score__grade">{result.grade}</span>
              </div>
            </div>

            <div className="report__counts">
              <span className="report__counts-note">
                Average of {result.scanned} pages. Sorted worst first — the bottom of a site is
                where the traffic leaks.
              </span>
            </div>

            <div className="sample-table">
              <div className="sample-table__head">
                <span>Page</span>
                <span>Score</span>
                <span>Worst findings</span>
              </div>
              {result.pages.map((page) => (
                <div className="sample-table__row" key={page.url}>
                  <span className="sample-table__url mono">
                    {page.url.replace(/^https?:\/\/[^/]+/, '') || '/'}
                  </span>
                  <span className={`sample-table__score sample-table__score--${page.grade.toLowerCase().replace(' ', '-')}`}>
                    {page.error ? page.grade : page.score}
                  </span>
                  <span className="sample-table__worst">
                    {page.error
                      ? page.error
                      : page.worst.length
                        ? page.worst.join(' · ')
                        : 'Clean'}
                  </span>
                </div>
              ))}
            </div>

            {result.common.length > 0 && (
              <div className="sample-common">
                <span className="eyebrow">Across the sample</span>
                <ul>
                  {result.common.map((item) => (
                    <li key={item.label}>
                      <b>{item.count}</b> × {item.label}
                    </li>
                  ))}
                </ul>
                <p>
                  A rule that shows up on most pages is one template, not ten bugs. Fix it once in
                  the layout and re-scan.
                </p>
              </div>
            )}

            {result.quota && (
              <p className={`quota${result.quota.remaining <= 1 ? ' quota--low' : ''}`}>
                {result.quota.remaining === 0
                  ? 'That was the last scan this hour.'
                  : `${result.quota.remaining} of ${result.quota.limit} scans left this hour.`}
              </p>
            )}
          </div>

          <SubscribeForm context="report" />
        </>
      )}
    </div>
  );
}