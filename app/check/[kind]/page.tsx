import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Inspector } from '@/components/Inspector';
import { KINDS, KIND_META, metaFor } from '@/lib/inspect';
import type { Kind } from '@/lib/inspect/core';
import { GUIDES } from '@/lib/inspect/guides';
import { KIND_FAQ } from '@/lib/inspect/faq';
import { KIND_READ_NEXT } from '@/lib/inspect/related';
import { KIND_REFERENCE } from '@/lib/inspect/reference';
import { KIND_SEO } from '@/lib/inspect/seo';
import { JsonLd, breadcrumb, pageMeta } from '@/lib/seo';
import { site } from '@/lib/site';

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
    titleIsFull: seo.titleIsFull,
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
  const seo = KIND_SEO[meta.kind];
  const guide = GUIDES[meta.kind];
  const faq = KIND_FAQ[meta.kind];
  const readNext = KIND_READ_NEXT[meta.kind];
  const reference = KIND_REFERENCE[meta.kind];
  const others = KINDS.filter((item) => item !== meta.kind).map((item) => KIND_META[item]);
  const path = `/check/${meta.kind}/`;

  /** 工具页的 WebApplication 声明：告诉搜索引擎这是一个可以直接用的免费工具 */
  const webAppSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    '@id': `${site.url}${path}#app`,
    name: meta.anchor.replace(/\b\w/g, (letter) => letter.toUpperCase()),
    url: `${site.url}${path}`,
    applicationCategory: 'DeveloperApplication',
    applicationSubCategory: 'SEO tool',
    operatingSystem: 'Web',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    description: seo.description,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      description: 'Free, no account required.',
    },
    publisher: { '@id': `${site.url}/#organization` },
  };

  const faqSchema = faq
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faq.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      }
    : null;

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">
            Free · no signup · {meta.scope === 'domain' ? 'whole domain' : 'single page'}
          </span>
          <h1 className="page-head__title">{seo.h1 ?? meta.h1}</h1>
          {/* 品牌化的那句降级为副题：搜索结果里要有搜索词，页面上要留住语气 */}
          {seo.h1 ? <p className="page-head__tagline">{meta.h1}</p> : null}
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

      {/* -------------------------------------------------------------- why */}
      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Why this one matters</span>
              <h2 className="h2">It fails silently</h2>
              <p className="lede">{meta.why}</p>
              <p className="lede">
                Nothing in this check needs a browser, a login or the site owner’s cooperation —
                which is exactly why it is the kind of thing you want to run before a handover
                instead of after.
              </p>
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

      {/* -------------------------------------------------------- reference */}
      {reference ? (
        <section className="section section--tight" id="reference">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">{reference.eyebrow}</span>
                <h2 className="h2">{reference.title}</h2>
                {reference.lead ? <p className="lede">{reference.lead}</p> : null}
              </div>
            </div>

            {reference.code ? (
              <pre className="guide__curl">
                <code>{reference.code.body}</code>
              </pre>
            ) : null}

            {reference.rows ? (
              <dl className="ref-table" aria-label={reference.rowsLabel}>
                {reference.rows.map((row) => (
                  <div className="ref-table__row" key={row.k}>
                    <dt className="ref-table__key">{row.k}</dt>
                    <dd className="ref-table__val">{row.v}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------------------- faq */}
      {faq ? (
        <section className="section section--tight" id="faq">
          <div className="container">
            <div className="section-head">
              <div>
                <span className="eyebrow">Questions</span>
                <h2 className="h2">Redirect chains, 301 vs 302, and how many hops is too many</h2>
              </div>
            </div>
            <dl className="faq">
              {faq.map((item) => (
                <div className="faq__item" key={item.question}>
                  <dt className="faq__q">{item.question}</dt>
                  <dd className="faq__a">{item.answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      ) : null}

      {/* --------------------------------------------------------- read next */}
      {readNext ? (
        <section className="section section--tight">
          <div className="container">
            <p className="read-next">
              {readNext.lead}{' '}
              {readNext.links.map((link, index) => (
                <span key={link.href}>
                  {index === 0 ? 'the ' : index === readNext.links.length - 1 ? ', and the ' : ', the '}
                  <Link href={link.href}>{link.label}</Link>
                </span>
              ))}
              .
              {readNext.note ? (
                <>
                  {' '}
                  {readNext.note.before}
                  <Link href={readNext.note.href}>{readNext.note.label}</Link>
                  {readNext.note.after}
                </>
              ) : null}
            </p>
          </div>
        </section>
      ) : null}

      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">The other five</span>
              <h2 className="h2">If it is not the {meta.anchor}, it is one of these</h2>
            </div>
          </div>

          <ul className="check-list">
            {others.map((item, index) => (
              <li key={item.kind}>
                <span className="check-list__num">{String(index + 1).padStart(2, '0')}</span>
                <Link className="check-list__name" href={`/check/${item.kind}/`}>
                  {item.anchor}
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

      {/* --------------------------------------------------------- paid plan */}
      <section className="section" id="paid">
        <div className="container">
          <div className="paid-block">
            <div className="paid-block__head">
              <span className="eyebrow">What the paid plan adds</span>
              <h2 className="h2">The same check, on every page, every week</h2>
            </div>
            <ul className="split__list">
              <li>Every URL discovered, not just the one you pasted</li>
              <li>Re-runs on a schedule and keeps the history</li>
              <li>Diff: new problems, fixed ones, still-there ones</li>
              <li>White-label PDF, sent to the client from your address</li>
            </ul>
            <Link href="/pricing/" className="btn btn--primary">
              See plans
            </Link>
          </div>
        </div>
      </section>

      <JsonLd data={webAppSchema} />
      {faqSchema ? <JsonLd data={faqSchema} /> : null}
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
