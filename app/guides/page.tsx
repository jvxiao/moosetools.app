import Link from 'next/link';
import type { Metadata } from 'next';
import { GUIDES } from '@/lib/guides';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Guides',
  description:
    'Notes on the parts of a small site that break quietly: the order to fix findings in, why canonical tags go wrong, why a stray 302 outlives its reason, and why sitemap lastmod dates are usually a lie.',
  path: '/guides/',
});

export default function GuidesIndex() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Guides</span>
          <h1 className="page-head__title">Four things that break quietly</h1>
          <p className="page-head__sub">
            Not tutorials. Each one is a single argument about a decision you will make on a real
            site, written after making it wrong first.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="guide-list">
            {GUIDES.map((guide) => (
              <article className="guide-card" key={guide.slug}>
                <div className="guide-card__meta">
                  <span>
                    {new Date(guide.date).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                  <span>{guide.minutes} min</span>
                </div>
                <h2 className="guide-card__title">
                  <Link href={`/guides/${guide.slug}/`}>{guide.title}</Link>
                </h2>
                <p className="guide-card__blurb">{guide.description}</p>
                <Link className="guide-card__link" href={`/guides/${guide.slug}/`}>
                  Read it →
                </Link>
              </article>
            ))}
          </div>

          <p className="vs-source">
            The single checks are documented separately:{' '}
            <Link href="/tools/">six of them</Link> each have a page with the rule, the failure
            modes and the fix.
          </p>
        </div>
      </section>
    </>
  );
}