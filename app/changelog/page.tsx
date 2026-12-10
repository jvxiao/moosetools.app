import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Changelog',
  description: 'What shipped on MooseTools, and when. No vanity releases.',
  path: '/changelog/',
});

const entries = [
  {
    date: '2026-12-10',
    title: 'Six single-purpose checkers',
    body: 'robots.txt, sitemap, redirect chain, hreflang, structured data and link preview. Each one is a page you can paste a URL into and get a verdict with the fix written out — no signup, no email wall.',
  },
  {
    date: '2026-12-10',
    title: 'Narrowed the product',
    body: 'Twelve tools went down to one engine and six checkers. The blog post version: general-purpose developer tools are a traffic business, and this is not one. Page checks for people who ship sites for someone else are a trust business, and that is the one worth being in.',
  },
  {
    date: '2026-12-09',
    title: 'Free page check',
    body: 'Ten checks on any URL, a health score that is printed with its own formula, and the exact line to change for each finding. Free forever on one page, which is the only part that costs nothing to run.',
  },
  {
    date: '2026-12-09',
    title: 'Next.js 15.5.29',
    body: 'Upgraded off 15.4.x after Vercel started refusing builds on CVE-2025-66478. No behaviour change, one fewer thing to explain in a security review.',
  },
  {
    date: '2026-12-06',
    title: 'Site goes live',
    body: 'Landing page, pricing, and the first working tool: a JSON formatter and validator with exact error positions.',
  },
  {
    date: '2026-12-06',
    title: 'Design system, v1',
    body: 'Dark single-theme UI, one accent colour, one monospace stack. Deliberately boring: the checks should be the interesting part.',
  },
];

export default function ChangelogPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Changelog</span>
          <h1 className="page-head__title">What actually shipped</h1>
          <p className="page-head__sub">
            Newest first. Every entry is something you can open and use, not a press release.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="log-list">
          {entries.map((entry) => (
            <article className="log-entry" key={entry.date + entry.title}>
              <div className="log-entry__date">{entry.date}</div>
              <div>
                <h2 className="log-entry__title">{entry.title}</h2>
                <p className="log-entry__body">{entry.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}