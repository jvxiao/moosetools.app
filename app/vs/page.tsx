import Link from 'next/link';
import type { Metadata } from 'next';
import { COMPARES } from '@/lib/compare';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'How this compares',
  description:
    'An honest comparison against the three tools a freelancer is most likely already using: Screaming Frog, PageSpeed Insights and Ahrefs. Including when you should use them instead.',
  path: '/vs/',
});

/**
 * 对比页的索引。
 *
 * 这一页的存在理由不是「内容库」：是让搜「X alternative」的人落地时不迷路，
 * 也是给三个子页一个内链中心。所以每张卡片都写了「什么时候别用我们」那一句。
 */
export default function CompareIndex() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Compare</span>
          <h1 className="page-head__title">Choose the tool, not the logo</h1>
          <p className="page-head__sub">
            Three comparisons, each written so the other side wins where it deserves to. If a page
            here reads like marketing, the criteria are wrong — so the criteria are on the page.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="compare-grid">
            {COMPARES.map((compare) => (
              <article className="compare-card" key={compare.slug}>
                <span className="compare-card__kicker">vs {compare.competitor}</span>
                <h2 className="compare-card__title">
                  <Link href={`/vs/${compare.slug}/`}>{compare.title}</Link>
                </h2>
                <p className="compare-card__blurb">{compare.sub}</p>
                <p className="compare-card__pick">
                  <strong>Use them instead if</strong> {compare.pickThem[0]}
                </p>
                <Link className="compare-card__link" href={`/vs/${compare.slug}/`}>
                  Read the comparison →
                </Link>
              </article>
            ))}
          </div>

          <p className="vs-source">
            None of these tools paid for placement, and there are no affiliate links on this site.
            Comparisons describe publicly visible product behaviour as of the dates in the
            changelog.
          </p>
        </div>
      </section>
    </>
  );
}