import Link from 'next/link';
import type { Metadata } from 'next';
import { site } from '@/lib/site';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'About',
  description:
    'MooseTools runs page checks for people who ship sites for other people. Free single-page checks, paid full-site crawls, no ads and no forced signup.',
  path: '/about/',
});

export default function AboutPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">About</span>
          <h1 className="page-head__title">Built for the week after handover</h1>
          <p className="page-head__sub">
            Every freelancer knows the email. The site went live, everyone was happy, and three
            weeks later the client asks why nothing shows up on Google. Nine times out of ten it
            is a noindex meta tag, a canonical pointing at staging, or a redirect chain nobody
            looked at.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="prose">
          <h2>What this is</h2>
          <p>
            One checker that reads the HTML your server actually sends and tells you what is
            broken, in the order that matters. It is deliberately not a dashboard, not a
            &ldquo;workspace&rdquo;, and not a platform. Paste a URL, read ten lines, fix the two
            that count.
          </p>

          <h2>The four rules</h2>
          <ul>
            <li>One page, one job. No workspace to set up before a tool works.</li>
            <li>The free tier stops at site size, not at feature count. Anything you can learn from one page stays free.</li>
            <li>No ads, no ad networks, no cross-site tracking. Traffic measurement, when it arrives, will be cookieless and single-site.</li>
            <li>Cancel in two clicks and take your data with you as CSV.</li>
          </ul>

          <h2>Why .app</h2>
          <p>
            Two reasons. It is honest about who this is for — people who ship sites — and it is a
            hard technical guarantee. <code>.app</code> is on the HSTS preload list, so browsers
            refuse to load the site over plain HTTP at all. No downgrade path, no insecure staging
            surprise, no mixed-content footnote.
          </p>

          <h2>How the paywall works</h2>
          <p>
            Free checks one page, as many times as you like, without an account. Paid crawls the
            whole site — up to 500 pages — re-runs on a schedule, diffs against the previous run,
            and produces a PDF you can send to whoever asked the question. That is the entire
            difference. There is no feature stacking, no &ldquo;advanced&rdquo; tier hiding the
            useful part.
          </p>
          <p>
            The reason is boring and honest: a single-page check costs nothing to run. A crawl
            that runs every Monday and keeps a year of history costs a server, a queue, and a
            database. Charging for the part with a bill attached is the only pricing that stays
            stable.
          </p>

          <h2>What we do with your data</h2>
          <p>
            Free checks are not saved as projects — the URL is fetched, scored, and forgotten.
            Requests are logged for abuse prevention only. Full-site crawls require you to prove
            you own the domain first, by DNS record or a file in the root, and the results belong
            to the account that ran them. Nothing is sold or shared. Full detail is in the{' '}
            <Link href="/privacy/">privacy policy</Link>.
          </p>

          <h2>Roadmap, publicly</h2>
          <p>
            The <Link href="/changelog/">changelog</Link> is the roadmap. No quarterly strategy
            deck, no &ldquo;coming soon&rdquo; banner that has been there for two years.
          </p>
          <p>
            If a check is wrong or a limit is silly, email{' '}
            <a href={`mailto:${site.email}`}>{site.email}</a> — it reaches the person who wrote
            the code, not a ticket queue.
          </p>
        </div>
      </div>
    </>
  );
}