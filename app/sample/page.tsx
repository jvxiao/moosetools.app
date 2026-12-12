import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteScan } from '@/components/SiteScan';
import { pageMeta } from '@/lib/seo';
import { SAMPLE_SIZE } from '@/lib/sample';

export const metadata: Metadata = pageMeta({
  title: 'Scan ten pages free',
  description:
    'Point this at a site and it reads the sitemap, checks up to ten pages, and shows the average score plus the findings that repeat across templates. No signup.',
  path: '/sample/',
});

/**
 * 免费样本页。
 *
 * 定位是一句必须写在页面上的话：这不是全站爬取。承诺「扫十页」并解释这十页怎么挑出来的，
 * 比含糊地说「扫描你的站点」更难让人失望。
 */
export default function SamplePage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Free · {SAMPLE_SIZE} pages · no signup</span>
          <h1 className="page-head__title">Ten pages, worst first</h1>
          <p className="page-head__sub">
            One page tells you if the page is fine. Ten pages tell you if the template is fine —
            and which URL in the sitemap is quietly rotting.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <SiteScan />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="split">
            <div className="split__col">
              <span className="eyebrow">How the ten are chosen</span>
              <ul className="tick-list">
                <li>The homepage first, always.</li>
                <li>
                  Then up to nine URLs from the sitemap, evenly spaced through the list — taking the
                  first nine would only scan whatever was published last.
                </li>
                <li>
                  No sitemap? It falls back to links found on the homepage, and says so on the
                  result.
                </li>
                <li>Pages that time out are marked as skipped, not counted as clean.</li>
              </ul>
            </div>
            <div className="split__col split__col--paid">
              <span className="eyebrow">What the paid plan adds</span>
              <ul className="tick-list">
                <li>Every URL, not a sample — the whole sitemap, queued.</li>
                <li>Re-runs on a schedule and diffs against the last crawl.</li>
                <li>Tells you which page got worse this week, not just what is wrong now.</li>
                <li>A white-label PDF you can send instead of a link.</li>
              </ul>
              <p className="split__note">
                <Link href="/pricing/">See the pricing →</Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}