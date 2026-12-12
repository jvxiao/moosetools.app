import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { COMPARES, compareBySlug } from '@/lib/compare';
import { JsonLd, breadcrumb, pageMeta } from '@/lib/seo';
import { site } from '@/lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return COMPARES.map((compare) => ({ slug: compare.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const compare = compareBySlug(slug);
  if (!compare) return {};

  return pageMeta({
    title: compare.title,
    description: compare.sub,
    path: `/vs/${compare.slug}/`,
  });
}

export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const compare = compareBySlug(slug);
  if (!compare) notFound();

  const others = COMPARES.filter((item) => item.slug !== compare.slug);

  return (
    <>
      <JsonLd
        data={breadcrumb([
          { name: 'Home', path: '/' },
          { name: 'Compare', path: '/vs/' },
          { name: compare.competitor, path: `/vs/${compare.slug}/` },
        ])}
      />

      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Compare · {compare.competitor}</span>
          <h1 className="page-head__title">{compare.title}</h1>
          <p className="page-head__sub">{compare.sub}</p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="split">
            <div className="split__col">
              <span className="eyebrow">What they are good at</span>
              <p className="lede">{compare.theirStrength}</p>
            </div>
            <div className="split__col">
              <span className="eyebrow">Where this fits</span>
              <p className="lede">{compare.ourAngle}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <span className="eyebrow">Side by side</span>
          <h2 className="h2">{compare.rows.length} differences that decide it</h2>

          <div className="vs-table">
            <div className="vs-table__head">
              <span />
              <span>MooseTools</span>
              <span>{compare.competitor}</span>
            </div>
            {compare.rows.map((row) => (
              <div className="vs-table__row" key={row.dimension}>
                <span className="vs-table__dim">{row.dimension}</span>
                <span>{row.ours}</span>
                <span>{row.theirs}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="split">
            <div className="split__col">
              <h2 className="h3">Pick {compare.competitor} if</h2>
              <ul className="tick-list">
                {compare.pickThem.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <div className="split__col">
              <h2 className="h3">Pick this if</h2>
              <ul className="tick-list">
                {compare.pickUs.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>

          <p className="vs-verdict">{compare.verdict}</p>

          <div className="cta-band">
            <h2 className="cta-band__title">Try it on the page that is bothering you</h2>
            <p className="cta-band__sub">
              Ten checks, no signup, no cookie. If the page is clean you will know in ten seconds.
            </p>
            <div className="cta-band__actions">
              <Link href="/site-audit/" className="btn btn--primary">
                Check a page
              </Link>
              <Link href="/pricing/" className="btn btn--ghost">
                What the paid crawl adds
              </Link>
            </div>
          </div>

          <p className="vs-more">
            Also compared:{' '}
            {others.map((item, index) => (
              <span key={item.slug}>
                {index > 0 && ' · '}
                <Link href={`/vs/${item.slug}/`}>{item.competitor}</Link>
              </span>
            ))}
            . Or read{' '}
            <Link href="/vs/">all three</Link> with the reasoning behind each line.
          </p>

          <p className="vs-source">
            Everything above describes what each product publicly does. {site.name} is built by one
            person, so treat the comparison as an opinion with the criteria shown, not a benchmark.
          </p>
        </div>
      </section>
    </>
  );
}