import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Inspector } from '@/components/Inspector';
import { KINDS, KIND_META, metaFor } from '@/lib/inspect';
import type { Kind } from '@/lib/inspect/core';

export const dynamicParams = false;

export function generateStaticParams() {
  return KINDS.map((kind) => ({ kind }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ kind: string }>;
}): Promise<Metadata> {
  const { kind } = await params;
  const meta = KIND_META[kind as Kind];
  if (!meta) return {};

  return {
    title: `${meta.name} — free, no signup`,
    description: `${meta.lead} Runs in seconds against the live site.`,
    alternates: { canonical: `/check/${meta.kind}/` },
    openGraph: {
      title: `${meta.name} — MooseTools`,
      description: meta.lead,
      url: `/check/${meta.kind}/`,
      type: 'website',
    },
  };
}

export default async function CheckPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!KINDS.includes(kind as Kind)) notFound();

  const meta = metaFor(kind);
  const others = KINDS.filter((item) => item !== meta.kind).map((item) => KIND_META[item]);

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">
            Free · no signup · {meta.scope === 'domain' ? 'whole domain' : 'single page'}
          </span>
          <h1 className="page-head__title">{meta.h1}</h1>
          <p className="page-head__sub">{meta.lead}</p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <Inspector
            kind={meta.kind}
            placeholder={meta.placeholder}
            example={meta.example}
            cta={meta.scope === 'domain' ? 'Check this domain' : 'Check this page'}
          />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="split">
            <div className="split__col">
              <span className="eyebrow">Why this one matters</span>
              <h2 className="h2">It fails silently</h2>
              <p className="lede">{meta.why}</p>
              <p className="lede">
                Nothing in this check needs a browser, a login or the site owner’s cooperation —
                which is exactly why it is the kind of thing you want to run before a handover
                instead of after.
              </p>
            </div>

            <div className="split__col split__col--paid">
              <span className="eyebrow">What the paid plan adds</span>
              <h2 className="h2">The same check, on every page, every week</h2>
              <ul className="split__list">
                <li>Every URL discovered, not just the one you pasted</li>
                <li>Re-runs on a schedule and keeps the history</li>
                <li>Diff: new problems, fixed ones, still-there ones</li>
                <li>White-label PDF, sent to the client from your address</li>
              </ul>
              <Link href="/pricing/" className="btn btn--primary btn--sm">
                See plans
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">The other five</span>
              <h2 className="h2">Same engine, different question</h2>
            </div>
          </div>

          <ul className="check-list">
            {others.map((item, index) => (
              <li key={item.kind}>
                <span className="check-list__num">{String(index + 1).padStart(2, '0')}</span>
                <Link className="check-list__name" href={`/check/${item.kind}/`}>
                  {item.nav}
                </Link>
                <span className="check-list__note">{item.lead}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="cta-band">
            <h2 className="cta-band__title">One page is free forever.</h2>
            <p className="cta-band__sub">
              The whole site, on a schedule, with a diff and a PDF — that is the part that costs
              money to run, so that is the part we charge for.
            </p>
            <div className="cta-band__actions">
              <Link href="/site-audit/" className="btn btn--primary">
                Run the full page audit
              </Link>
              <Link href="/pricing/" className="btn btn--ghost">
                Compare plans
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}