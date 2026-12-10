'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Inspection, Kind } from '@/lib/inspect/core';

type State =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'done'; result: Inspection }
  | { phase: 'error'; message: string; code: string };

const LEVEL_LABEL: Record<'good' | 'warn' | 'fail', string> = {
  good: 'Pass',
  warn: 'Check',
  fail: 'Fail',
};

const STATE_TEXT: Record<'good' | 'warn' | 'fail', string> = {
  good: 'No blocking problems',
  warn: 'Worth a look',
  fail: 'Needs fixing',
};

function Facts({ items }: { items: Inspection['facts'] }) {
  return (
    <dl className="insp__facts">
      {items.map((fact) => (
        <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd className={fact.mono ? 'mono' : undefined}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Rows({
  items,
  head,
  uppercase = true,
}: {
  items: NonNullable<Inspection['steps']>;
  head: string;
  uppercase?: boolean;
}) {
  return (
    <div className="insp__rows">
      <span className="insp__rows-head">{head}</span>
      <ol className="insp__rowlist">
        {items.map((item) => (
          <li className="insp__row" key={`${item.n}-${item.url}`}>
            <span className="insp__row-n">{item.n}</span>
            <span className={`insp__row-status${uppercase ? '' : ' insp__row-status--asis'}`}>
              {item.status}
            </span>
            <span className="insp__row-url mono">{item.url}</span>
            {item.note && <span className="insp__row-note">{item.note}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Inspector({
  kind,
  placeholder,
  example,
  cta,
}: {
  kind: Kind;
  placeholder: string;
  example: string;
  cta: string;
}) {
  const [url, setUrl] = useState('');
  const [state, setState] = useState<State>({ phase: 'idle' });
  const inputRef = useRef<HTMLInputElement>(null);
  const started = useRef(false);

  const run = useCallback(
    async (target: string) => {
      if (!target.trim()) {
        inputRef.current?.focus();
        return;
      }
      setState({ phase: 'loading' });
      try {
        const res = await fetch(`/api/inspect/${kind}/?url=${encodeURIComponent(target)}`);
        const payload = (await res.json()) as
          | { ok: true; result: Inspection }
          | { ok: false; error: string; code: string };

        if (!res.ok || payload.ok !== true) {
          const failed = payload as { error?: string; code?: string };
          setState({
            phase: 'error',
            message: failed.error ?? 'The check failed.',
            code: failed.code ?? 'unknown',
          });
          return;
        }

        setState({ phase: 'done', result: payload.result });
        const next = new URL(window.location.href);
        next.searchParams.set('url', target);
        window.history.replaceState(null, '', next.toString());
      } catch {
        setState({
          phase: 'error',
          message: 'Could not reach the checker. Check your connection and try again.',
          code: 'network',
        });
      }
    },
    [kind]
  );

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

  return (
    <div className="insp">
      <form
        className="audit__form"
        onSubmit={(event) => {
          event.preventDefault();
          void run(url);
        }}
      >
        <label className="sr-only" htmlFor={`insp-${kind}`}>
          Target URL
        </label>
        <input
          id={`insp-${kind}`}
          ref={inputRef}
          className="audit__input"
          type="text"
          inputMode="url"
          autoComplete="url"
          spellCheck={false}
          placeholder={placeholder}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
        <button className="btn btn--primary" type="submit" disabled={state.phase === 'loading'}>
          {state.phase === 'loading' ? 'Checking…' : cta}
        </button>
      </form>

      <p className="audit__note">
        No signup, no email. Try <button type="button" className="insp__example" onClick={() => { setUrl(example); void run(example); }}>{example}</button> if you just want to see the output.
      </p>

      {state.phase === 'loading' && (
        <div className="audit__loading">
          <span className="audit__spinner" aria-hidden="true" />
          Fetching and reading…
        </div>
      )}

      {state.phase === 'error' && (
        <div className="tool-error">
          <strong>{state.code}</strong> — {state.message}
        </div>
      )}

      {result && (
        <div className="report">
          <div className="report__head">
            <div>
              <span className="eyebrow">Result</span>
              <h2 className="report__host mono">{result.target}</h2>
              <p className="report__meta">{STATE_TEXT[result.state]}</p>
            </div>
            <div className={`insp__headline insp__headline--${result.state}`}>
              <span className="insp__headline-num">{result.headline}</span>
              <span className="insp__headline-label">{result.headlineLabel}</span>
            </div>
          </div>

          {result.card && (
            <div className="ogcard">
              <div className="ogcard__frame">
                {result.card.image ? (
                  // 预览图走原生 img：尺寸不可预知，next/image 在这里帮不上忙
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="ogcard__image" src={result.card.image} alt="" loading="lazy" />
                ) : (
                  <div className="ogcard__image ogcard__image--empty">no image</div>
                )}
                <div className="ogcard__body">
                  <span className="ogcard__site">{result.card.site}</span>
                  <strong className="ogcard__title">{result.card.title}</strong>
                  <span className="ogcard__desc">{result.card.description || '—'}</span>
                  <span className="ogcard__url mono">{result.card.url}</span>
                </div>
              </div>
              <p className="ogcard__note">
                Rendered from the tags a scraper reads. Slack, LinkedIn and X differ slightly in
                spacing and truncation, but not in which fields they use.
              </p>
            </div>
          )}

          <Facts items={result.facts} />

          {result.steps && result.steps.length > 0 && (
            <Rows items={result.steps} head={result.kind === 'redirect' ? 'Redirect chain' : 'Entries'} />
          )}

          {result.sample && result.sample.length > 0 && (
            <Rows
              items={result.sample}
              head={result.kind === 'sitemap' ? 'Sampled live URLs' : 'Declared languages'}
              uppercase={result.kind !== 'hreflang'}
            />
          )}

          <section className="insp__findings">
            <h3 className="insp__findings-title">
              Findings <span>{result.findings.length}</span>
            </h3>
            <ul className="finding-list">
              {result.findings.map((item, index) => (
                <li className={`finding finding--${item.level}`} key={`${item.label}-${index}`}>
                  <span className="finding__dot" aria-hidden="true" />
                  <div>
                    <span className="finding__label">
                      {item.label}
                      <em>{LEVEL_LABEL[item.level]}</em>
                    </span>
                    <p className="finding__detail">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="report__foot">
            <p>
              One page, one moment. The paid plan re-runs every check on a schedule, diffs the
              result against last week, and emails the PDF to your client with your logo on it.
            </p>
            <a className="btn btn--ghost btn--sm" href="/pricing/">
              See what the scheduled crawl adds →
            </a>
          </div>
        </div>
      )}
    </div>
  );
}