import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Inspector } from '@/components/Inspector';
import { KINDS, KIND_META, metaFor } from '@/lib/inspect';
import type { Kind } from '@/lib/inspect/core';
import { GUIDES } from '@/lib/inspect/guides';
import { KIND_SEO } from '@/lib/inspect/seo';
import { JsonLd, breadcrumb, pageMeta } from '@/lib/seo';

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
  const seo = KIND_SEO[kind as Kind];
  if (!meta || !seo) return {};

  return pageMeta({
    title: seo.title,
    description: seo.description,
    path: `/check/${meta.kind}/`,
    image: `/og/${meta.kind}.png`,
    ogTitle: meta.h1,
  });
}

export default async function CheckPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!KINDS.includes(kind as Kind)) notFound();

  const meta = metaFor(kind);
  const guide = GUIDES[meta.kind];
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

      {/* ------------------------------------------------------- check by hand */}
      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Or do it yourself</span>
              <h2 className="h2">How to check this without us</h2>
              <p className="lede">
                Everything below is one command and thirty seconds of reading. If you only need it
                once, use the command — the tool earns its place by running it on every page, every
                week.
              </p>
            </div>
          </div>

          <pre className="guide__curl">
            <code>{guide.curl}</code>
          </pre>

          <ul className="guide__manual">
            {guide.manual.map((item, index) => (
              <li key={item.title}>
                <span className="guide__num">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ flags */}
      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">What it reports</span>
              <h2 className="h2">Everything this check looks for</h2>
            </div>
          </div>

          <ul className="guide__flags">
            {guide.flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* ------------------------------------------------------------ cases */}
      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Two we see every week</span>
              <h2 className="h2">How it actually breaks</h2>
            </div>
          </div>

          <div className="guide__cases">
            {guide.cases.map((item) => (
              <article key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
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

      <JsonLd
        data={breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Checks', path: '/tools/' },
          { name: KIND_META[meta.kind].nav, path: `/check/${meta.kind}/` },
        ])}
      />
    </>
  );
}