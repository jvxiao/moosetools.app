'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { decodeSnapshot, type ShareSnapshot } from '@/lib/share';
import { SubscribeForm } from '@/components/SubscribeForm';
import { CheckLinks } from '@/components/CheckLinks';

type State =
  | { phase: 'reading' }
  | { phase: 'ready'; snapshot: ShareSnapshot }
  | { phase: 'empty' }
  | { phase: 'broken' };

const SEVERITY_LABEL = { high: 'High', medium: 'Medium', low: 'Low' } as const;
const ORDER = ['high', 'medium', 'low'] as const;

function gradeClass(grade: string) {
  return `score score--${grade.toLowerCase().replace(' ', '-')}`;
}

type Props = {
  /** 服务端短链页（/r/[id]）直接把快照传进来；长链页留空，由组件解码 ?d=。 */
  snapshot?: ShareSnapshot;
  /** 短链快照存在服务端，说明文案要和「全在 URL 里」的长链区分开。 */
  stored?: boolean;
};

export function SharedReport({ snapshot: initial, stored = false }: Props) {
  const [state, setState] = useState<State>(
    initial ? { phase: 'ready', snapshot: initial } : { phase: 'reading' }
  );

  useEffect(() => {
    if (initial) return;
    const encoded = new URLSearchParams(window.location.search).get('d');
    if (!encoded) {
      setState({ phase: 'empty' });
      return;
    }

    let alive = true;
    decodeSnapshot(encoded).then((snapshot) => {
      if (!alive) return;
      setState(snapshot ? { phase: 'ready', snapshot } : { phase: 'broken' });
    });

    return () => {
      alive = false;
    };
  }, [initial]);

  if (state.phase === 'reading') {
    return (
      <section className="section">
        <div className="container">
          <p className="snap__pending">Reading the report…</p>
        </div>
      </section>
    );
  }

  if (state.phase === 'empty' || state.phase === 'broken') {
    return (
      <section className="section">
        <div className="container">
          <div className="snap__fallback">
            <span className="eyebrow">Nothing to show</span>
            <h1 className="snap__fallback-title">
              {state.phase === 'empty'
                ? 'That link has no report in it.'
                : 'That link got cut somewhere along the way.'}
            </h1>
            <p>
              Shared results live inside the link itself — nothing is stored on our side, which also
              means a link truncated by a chat app cannot be rebuilt.
            </p>
            <div className="snap__fallback-actions">
              <Link className="btn btn--primary" href="/site-audit/">
                Run the check again
              </Link>
              <Link className="btn btn--ghost" href="/tools/">
                Browse every checker
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const { snapshot } = state;
  const [year, month, day] = snapshot.t.split('-');
  const checkedOn = month && day ? `${month}/${day}/${year}` : snapshot.t;
  const grouped = ORDER.map((severity) => ({
    severity,
    items: snapshot.i.filter((issue) => issue.se === severity),
  })).filter((group) => group.items.length > 0);

  return (
    <>
      <section className="section">
        <div className="container">
          <div className="snap">
            <div className="snap__head">
              <div>
                <span className="eyebrow">Shared result · single page</span>
                <h1 className="snap__host">{snapshot.h}</h1>
                <p className="snap__url mono">{snapshot.u}</p>
                <p className="snap__meta">
                  Checked {checkedOn} · {snapshot.c.h} high · {snapshot.c.m} medium · {snapshot.c.l}{' '}
                  low
                </p>
              </div>
              <div className={gradeClass(snapshot.g)}>
                <span className="score__num">{snapshot.s}</span>
                <span className="score__grade">{snapshot.g}</span>
              </div>
            </div>

            <div className="snap__note">
              {stored
                ? 'This is a snapshot: the page as it looked when it was checked. It is stored on MooseTools so the link stays short. No account and no email is attached to it.'
                : 'This is a snapshot: the page as it looked when it was checked, frozen in the link. No account, no tracking, nothing stored on our side.'}
            </div>

            {grouped.length === 0 ? (
              <div className="report__clean">
                <strong>Nothing to fix.</strong> This page passed every check — title, description,
                one H1, a canonical URL, indexable, alt text on images, internal links, redirects,
                mixed content and structured data.
              </div>
            ) : (
              grouped.map((group) => (
                <section className="snap__group" key={group.severity}>
                  <h2 className="snap__group-title">
                    {SEVERITY_LABEL[group.severity]} <span>{group.items.length}</span>
                  </h2>
                  <ul className="snap__list">
                    {group.items.map((issue) => (
                      <li key={`${issue.id}-${issue.l}`}>
                        <span className={`sev sev--${issue.se}`}>{SEVERITY_LABEL[issue.se]}</span>
                        <div>
                          <strong>{issue.l}</strong>
                          <p>{issue.d}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}

            <div className="snap__actions">
              <Link
                className="btn btn--primary"
                href={`/site-audit/?url=${encodeURIComponent(snapshot.u)}`}
              >
                Run this check again
              </Link>
              <Link className="btn btn--ghost" href="/pricing/">
                See what a full crawl adds
              </Link>
            </div>
          </div>

          <CheckLinks target={snapshot.h} />
          <SubscribeForm context="shared" checkedUrl={snapshot.u} />
        </div>
      </section>
    </>
  );
}