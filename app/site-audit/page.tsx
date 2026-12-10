import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteAudit } from '@/components/SiteAudit';
import { pageMeta } from '@/lib/seo';
import { KINDS, KIND_META } from '@/lib/inspect';

export const metadata: Metadata = pageMeta({
  title: 'Free page check — 10 SEO and hygiene checks in seconds',
  description:
    'Paste a URL and get a health score with the exact problems: missing title, broken internal links, redirect chains, noindex mistakes, invalid JSON-LD and more. No signup.',
  path: '/site-audit/',
  image: '/og/site-audit.png',
});

const checks = [
  ['Title', 'Missing, too short, or long enough to get cut off in results'],
  ['Meta description', 'Missing, or the wrong length for a search snippet'],
  ['Headings', 'No H1, or several competing for the same job'],
  ['Canonical', 'Missing, malformed, or pointing at another domain'],
  ['Noindex', 'Robots meta quietly telling search engines to skip the page'],
  ['Image alt text', 'Images with no alt attribute at all'],
  ['Internal links', 'Links that land on a 4xx or 5xx'],
  ['Redirect chains', 'More than one hop before the page loads'],
  ['Mixed content', 'HTTP resources pulled into an HTTPS page'],
  ['Structured data', 'JSON-LD blocks that fail to parse'],
];

export default function SiteAuditPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Free · no signup</span>
          <h1 className="page-head__title">Check a page before your client does</h1>
          <p className="page-head__sub">
            Paste any public URL. Ten checks run against the HTML the server actually
            sends, internal links get probed, and you get a score plus a list you can act on.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <SiteAudit />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">The checks</span>
              <h2 className="h2">Ten things that break quietly</h2>
              <p className="lede">
                None of these show up as a visible bug. All of them cost you traffic, or a
                client’s trust, weeks later.
              </p>
            </div>
          </div>

          <ul className="check-list">
            {checks.map(([name, note], index) => (
              <li key={name}>
                <span className="check-list__num">{String(index + 1).padStart(2, '0')}</span>
                <span className="check-list__name">{name}</span>
                <span className="check-list__note">{note}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Going deeper</span>
              <h2 className="h2">Six checks that need more than one page</h2>
              <p className="lede">
                The check above reads one document. These read the files and headers around it —
                the ones that decide whether the page gets indexed at all.
              </p>
            </div>
            <Link href="/tools/" className="btn btn--ghost btn--sm">
              All checks →
            </Link>
          </div>

          <ul className="check-list">
            {KINDS.map((kind, index) => {
              const item = KIND_META[kind];
              return (
                <li key={kind}>
                  <span className="check-list__num">{String(index + 1).padStart(2, '0')}</span>
                  <Link className="check-list__name" href={`/check/${kind}/`}>
                    {item.nav}
                  </Link>
                  <span className="check-list__note">{item.lead}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="split">
            <div className="split__col">
              <span className="eyebrow">Free, forever</span>
              <h2 className="h2">One page, unlimited times</h2>
              <ul className="split__list">
                <li>Any public URL, no account, no email wall</li>
                <li>A permanent, shareable result link</li>
                <li>The fix written out, not just the problem named</li>
                <li>30 checks per hour per address</li>
              </ul>
            </div>

            <div className="split__col split__col--paid">
              <span className="eyebrow">Paid</span>
              <h2 className="h2">The whole site, on a clock</h2>
              <ul className="split__list">
                <li>Up to 500 pages per crawl</li>
                <li>Re-runs weekly or daily, keeps the history</li>
                <li>Diff against last week: new, fixed, still there</li>
                <li>White-label PDF you can send to the client</li>
              </ul>
              <Link href="/pricing/" className="btn btn--primary btn--sm">
                See plans
              </Link>
            </div>
          </div>

          <p className="mono" style={{ marginTop: 28, fontSize: 12.5, color: 'var(--dim)' }}>
            The free tier deliberately stops at one page. Full-site crawling is the only thing
            behind the paywall, and it stays that way.
          </p>
        </div>
      </section>

      <section className="section section--tight">
        <div className="container">
          <div className="cta-band">
            <h2 className="cta-band__title">Ran the check. Now what?</h2>
            <p className="cta-band__sub">
              Most pages come back with two or three high-severity items. Fixing one is usually
              an afternoon.
            </p>
            <div className="cta-band__actions">
              <Link href="/pricing/" className="btn btn--primary">
                Put the whole site on a schedule
              </Link>
              <Link href="/tools/" className="btn btn--ghost">
                Browse every tool
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}