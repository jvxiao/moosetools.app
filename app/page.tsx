import Link from 'next/link';
import type { Metadata } from 'next';
import { PlanCard } from '@/components/PlanCard';
import { plans } from '@/lib/plans';
import { site } from '@/lib/site';
import { pageMeta } from '@/lib/seo';
import { KINDS, KIND_META } from '@/lib/inspect';

export const metadata: Metadata = pageMeta({
  title: `${site.name} — Find what broke before your client does`,
  description: site.description,
  path: '/',
});

const previewIssues = [
  { sev: 'high', label: 'Canonical points to another domain', meta: '3 pages' },
  { sev: 'high', label: 'Broken internal links', meta: '2 links' },
  { sev: 'medium', label: 'Redirect chain', meta: '2 hops' },
  { sev: 'low', label: 'Images without alt', meta: '7 images' },
] as const;

const steps = [
  {
    num: '01',
    title: 'Paste a URL',
    text: 'No account, no email, no credit card. The page gets fetched and read the way a crawler reads it — the HTML the server actually sends.',
  },
  {
    num: '02',
    title: 'Get a list, not a dashboard',
    text: 'Ten checks, a score out of 100, and two sentences per finding: why it matters, and what to change. Internal links get probed, so dead ends show up.',
  },
  {
    num: '03',
    title: 'Fix it, or put it on a schedule',
    text: 'One page is always free. When the site is bigger than one page, the paid plan crawls it weekly, compares against last week, and emails a PDF you can forward.',
  },
];

const principles = [
  {
    num: '01',
    title: 'No ads, no popups, no interstitials',
    text: 'Not on the free tier, not anywhere. A tool page should load and get out of the way.',
  },
  {
    num: '02',
    title: 'One page is free, forever',
    text: 'The paywall sits at site size, not at feature count. Everything you can check about a single page stays free.',
  },
  {
    num: '03',
    title: 'No bloat',
    text: 'One engine, eight sharp checks, no dashboard to learn. We would rather ship three things that work than thirty that almost do.',
  },
  {
    num: '04',
    title: 'No dark patterns',
    text: 'Cancel in two clicks. Export everything as CSV. 14-day refund, no exit survey.',
  },
];

const faqs = [
  {
    q: 'Do I need an account?',
    a: 'Not for the page check. Paste a URL and it runs. An account only exists for scheduled crawls, history, and reports — the parts that need something to remember you.',
  },
  {
    q: 'What exactly does the free check look at?',
    a: 'Ten things on one page: title, meta description, headings, canonical, robots noindex, image alt text, broken internal links, redirect chains, mixed content, and whether JSON-LD parses. Plus a score and a written fix for each finding.',
  },
  {
    q: 'Why does the free tier stop at one page?',
    a: 'Because crawling a whole site is the product, and giving it away removes the only reason to pay. Free is enough to find out whether the tool is worth your time; paid is for doing it every week without thinking about it.',
  },
  {
    q: 'Does it render JavaScript?',
    a: 'No. It reads the HTML the server sends. That covers traditional sites, server-rendered React, and most WordPress and Shopify setups. If your content only appears after client-side hydration, the checker will not see it — and neither will a fair number of crawlers.',
  },
  {
    q: 'Do you keep what I paste?',
    a: 'Free checks are not stored as projects. Requests are logged for abuse prevention only. Full-site crawls require you to prove you own the domain — DNS record or a file in the root — before anything gets crawled.',
  },
  {
    q: 'Can I use this in paid client work?',
    a: 'Yes, including reselling the reports. On Agency, remove our logo and put yours on it. We claim no rights over what you produce.',
  },
];

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((item) => ({
    '@type': 'Question',
    name: item.q,
    acceptedAnswer: { '@type': 'Answer', text: item.a },
  })),
};

export default function HomePage() {
  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <section className="hero">
        <div className="container hero__grid">
          <div>
            <span className="eyebrow">Free page check · no signup</span>

            <h1 className="hero__title">
              Check the page.
              <br />
              <em>Keep the client.</em>
            </h1>

            <p className="hero__sub">
              Ten checks on any URL, free and without an account — title, canonical, noindex,
              broken links, redirect chains, broken structured data. When you want the whole site
              watched every week, with a diff and a report you can put your name on, that is $19
              a month.
            </p>

            <div className="hero__cta">
              <Link href="/site-audit/" className="btn btn--primary">
                Check a page — free
              </Link>
              <Link href="/pricing/" className="btn btn--ghost">
                See the paid plan
              </Link>
            </div>

            <div className="hero__trust">
              <span>10 checks per page</span>
              <span>No account needed</span>
              <span>Results in about two seconds</span>
            </div>
          </div>

          <div className="panel" aria-hidden="true">
            <div className="panel__bar">
              <div className="panel__dots">
                <i />
                <i />
                <i />
              </div>
              <span className="panel__title">client-site.com</span>
              <span className="panel__badge">80 · Needs work</span>
            </div>

            <div className="panel__body">
              {previewIssues.map((issue) => (
                <div className="log-row" key={issue.label}>
                  <span className={`sev sev--${issue.sev}`}>{issue.sev}</span>
                  <span className="log-row__path">{issue.label}</span>
                  <span className="log-row__meta">{issue.meta}</span>
                </div>
              ))}
            </div>

            <div className="panel__foot">
              <span>crawled 42 pages</span>
              <code>3 new since last week</code>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- steps */}
      <section className="section" id="how">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">How it works</span>
              <h2 className="h2">Three steps, no dashboard</h2>
              <p className="lede">
                The tool is built for people who hand a site to a client and then get the email
                three weeks later asking why nothing shows up on Google.
              </p>
            </div>
            <Link href="/site-audit/" className="btn btn--ghost btn--sm">
              Run a check →
            </Link>
          </div>

          <ul className="check-list check-list--three">
            {steps.map((step) => (
              <li key={step.num}>
                <span className="check-list__num">{step.num}</span>
                <span className="check-list__name">{step.title}</span>
                <span className="check-list__note">{step.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------------- free vs paid */}
      <section className="section">
        <div className="container">
          <div className="split">
            <div className="split__col">
              <span className="eyebrow">Free, forever</span>
              <h2 className="h2">One page, unlimited times</h2>
              <ul className="split__list">
                <li>Any public URL, no account, no email wall</li>
                <li>Ten checks plus a score out of 100</li>
                <li>A permanent, shareable result link</li>
                <li>The fix written out, not just the problem named</li>
              </ul>
              <Link href="/site-audit/" className="btn btn--ghost btn--sm">
                Check a page
              </Link>
            </div>

            <div className="split__col split__col--paid">
              <span className="eyebrow">$19 / month</span>
              <h2 className="h2">The whole site, on a clock</h2>
              <ul className="split__list">
                <li>Up to 500 pages per crawl, 10 sites</li>
                <li>Re-runs weekly, keeps 90 days of history</li>
                <li>Diff against last week: new, fixed, still there</li>
                <li>PDF with your logo, ready to forward</li>
              </ul>
              <Link href="/pricing/" className="btn btn--primary btn--sm">
                See plans
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- six checks */}
      <section className="section section--tight">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Six single checks</span>
              <h2 className="h2">Or go straight at the thing that broke</h2>
              <p className="lede">
                Each one answers a single question in about two seconds, and tells you the line to
                change. Same engine as the full check, narrower question.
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

      {/* ---------------------------------------------------------- principles */}
      <section className="section">
        <div className="container principles">
          <div>
            <span className="eyebrow">Why &ldquo;Moose&rdquo;?</span>
            <h2 className="h2">Carries a lot. Doesn&apos;t need to be told twice.</h2>
            <p className="lede">
              A moose walks through terrain nothing else handles, and it has been doing that long
              before anyone wrote a framework for it. That is the bar we hold this tool to —
              boring, dependable, and still standing on Monday morning.
            </p>
            <p className="lede" style={{ marginTop: 18 }}>
              So we set four rules and refuse to break them for growth.
            </p>
          </div>

          <div className="principles__list">
            {principles.map((item) => (
              <div className="principle" key={item.num}>
                <span className="principle__num">{item.num}</span>
                <div>
                  <h3 className="principle__title">{item.title}</h3>
                  <p className="principle__text">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- pricing */}
      <section className="section" id="pricing">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Pricing</span>
              <h2 className="h2">Free until the site is bigger than a page</h2>
              <p className="lede">
                Two plans, one job: knowing what changed on the sites you are responsible for,
                before somebody else notices.
              </p>
            </div>
          </div>

          <div className="plans">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} compact />
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------- faq */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Questions</span>
              <h2 className="h2">Short answers, no marketing</h2>
            </div>
          </div>

          <div className="faq">
            {faqs.map((item) => (
              <details className="faq__item" key={item.q}>
                <summary>{item.q}</summary>
                <div className="faq__answer">{item.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ cta band */}
      <section className="section section--tight">
        <div className="container">
          <div className="cta-band">
            <h2 className="cta-band__title">Paste a URL. See what is broken.</h2>
            <p className="cta-band__sub">
              Ten checks, a score, and the fix. No email, no cookie wall, no &ldquo;continue with
              Google&rdquo;.
            </p>
            <div className="cta-band__actions">
              <Link href="/site-audit/" className="btn btn--primary">
                Check a page — free
              </Link>
              <Link href="/about/" className="btn btn--ghost">
                Why we built this
              </Link>
            </div>
          </div>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </>
  );
}