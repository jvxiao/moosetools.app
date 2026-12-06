import Link from 'next/link';
import type { Metadata } from 'next';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'About',
  description:
    'MooseTools is a small, independent toolkit for developers. One page per job, no ads, no forced signup, no tracking scripts.',
  alternates: { canonical: '/about/' },
};

export default function AboutPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">About</span>
          <h1 className="page-head__title">We build tools we actually use</h1>
          <p className="page-head__sub">
            MooseTools started as a folder of internal scripts. Every time we needed to validate
            a config file, catch a webhook or compress a batch of assets, we ended up on a site
            buried in ads and cookie banners. So we built the version we wanted.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="prose">
          <h2>The four rules</h2>
          <ul>
            <li>One page, one job. No dashboards to learn, no &ldquo;workspace&rdquo; to set up.</li>
            <li>Core tools work without an account. Signup only unlocks cloud features.</li>
            <li>No ads, no tracking scripts, no third-party analytics on tool pages.</li>
            <li>Cancel in two clicks and take your data with you.</li>
          </ul>

          <h2>Why .app</h2>
          <p>
            Two reasons. It is honest about what we build — tools for people who ship apps and
            APIs — and it is a hard technical guarantee. <code>.app</code> is on the HSTS preload
            list, so browsers refuse to load the site over plain HTTP at all. There is no
            downgrade path, no insecure staging surprise, no mixed-content footnote.
          </p>
          <p>
            It is a small thing. But a tools site should be able to point at something concrete
            when it claims to care about correctness.
          </p>

          <h2>How this stays small</h2>
          <p>
            Every tool is scoped to a single job and shipped only when it is actually better than
            the third result on Google. Things get cut. The changelog lists what shipped, and
            what quietly did not.
          </p>
          <p>
            If a tool breaks or a limit is wrong, email{' '}
            <a href={`mailto:${site.email}`}>{site.email}</a> — it reaches the person who wrote
            the code, not a ticket queue.
          </p>

          <h2>What we do with your data</h2>
          <p>
            Browser-based tools process data locally; it never reaches us. Server-side tools
            (webhook tester, uptime monitor, batch runner) say so on their own page, retain
            payloads only as long as needed to serve you, and never sell or share them. Full
            detail is in the <Link href="/privacy/">privacy policy</Link>.
          </p>

          <h2>Roadmap, publicly</h2>
          <p>
            The <Link href="/changelog/">changelog</Link> is the roadmap. No quarterly strategy
            deck, no &ldquo;coming soon&rdquo; banner that has been there for two years.
          </p>
        </div>
      </div>
    </>
  );
}