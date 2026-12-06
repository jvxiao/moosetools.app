import Link from 'next/link';
import type { Metadata } from 'next';
import { ToolCard } from '@/components/ToolCard';
import { PlanCard } from '@/components/PlanCard';
import { toolGroups, allTools, liveTools } from '@/lib/tools';
import { plans } from '@/lib/plans';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: `${site.name} — Sturdy Developer Tools, No Bloat`,
  description: site.description,
  alternates: { canonical: '/' },
};

const previewGroups = toolGroups.slice(0, 3);

const logRows = [
  { method: 'POST', path: '/hooks/9f3a · stripe', meta: '200 · 42ms' },
  { method: 'POST', path: '/hooks/9f3a · github', meta: '200 · 38ms' },
  { method: 'GET', path: '/hooks/9f3a · verify', meta: '200 · 11ms' },
  { method: 'POST', path: '/hooks/9f3a · shopify', meta: '200 · 57ms' },
  { method: 'POST', path: '/hooks/9f3a · clerk', meta: '200 · 24ms' },
];

const principles = [
  {
    num: '01',
    title: 'No ads, no popups, no interstitials',
    text: 'Not on the free tier, not anywhere. A tool page should load and get out of the way.',
  },
  {
    num: '02',
    title: 'No forced signup',
    text: 'Core tools work the moment the page renders. An account only buys cloud features.',
  },
  {
    num: '03',
    title: 'No bloat',
    text: 'One page, one job. We would rather ship eight sharp tools than eighty half-finished ones.',
  },
  {
    num: '04',
    title: 'No dark patterns',
    text: 'Cancel Pro in two clicks. Export your data whenever you want. 14-day refund, no questions.',
  },
];

const faqs = [
  {
    q: 'Do I need an account?',
    a: 'No. Every core tool works without signing up. An account is only needed for cloud sync, saved templates and uptime monitoring.',
  },
  {
    q: 'Is my data uploaded to your servers?',
    a: 'For browser-based tools, no — processing happens locally in your tab. Tools that genuinely need a server (webhook tester, uptime monitor, batch runner) say so on the tool page, and we retain payloads only as long as needed to serve you.',
  },
  {
    q: 'Why the .app domain?',
    a: 'Because we build tools for people who ship apps and APIs. It is also a hard guarantee: .app is on the HSTS preload list, so browsers refuse to load it over plain HTTP. No downgrade attacks, no insecure staging surprise.',
  },
  {
    q: 'Can I use the free tools commercially?',
    a: 'Yes, including in paid client work. Whatever you produce with a tool is yours — we claim no rights over your input or output.',
  },
  {
    q: 'How do I cancel Pro?',
    a: 'From the billing page, in two clicks. Access continues until the end of the period you already paid for, and you can export everything before it lapses.',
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
            <span className="eyebrow">Free tools · no signup</span>

            <h1 className="hero__title">
              Sturdy developer tools
              <br />
              No bloat. <em>No ads.</em>
            </h1>

            <p className="hero__sub">
              A fast, ad-free toolkit for everyday development work — JSON, webhooks, SVG,
              regex and more. Everything runs in your browser, and nothing important ever
              asks you to create an account first.
            </p>

            <div className="hero__cta">
              <Link href="/tools/" className="btn btn--primary">
                Start using free tools
              </Link>
              <Link href="/pricing/" className="btn btn--ghost">
                See Pro plans
              </Link>
            </div>

            <div className="hero__trust">
              <span>Free forever for core tools</span>
              <span>No tracking scripts</span>
              <span>{allTools.length} tools, {liveTools.length} live today</span>
            </div>
          </div>

          <div className="panel" aria-hidden="true">
            <div className="panel__bar">
              <div className="panel__dots">
                <i />
                <i />
                <i />
              </div>
              <span className="panel__title">webhook-tester</span>
              <span className="panel__badge">Preview</span>
            </div>

            <div className="panel__body">
              {logRows.map((row) => (
                <div className="log-row" key={row.path}>
                  <span
                    className={`log-row__method ${
                      row.method === 'POST' ? 'log-row__method--post' : 'log-row__method--get'
                    }`}
                  >
                    {row.method}
                  </span>
                  <span className="log-row__path">{row.path}</span>
                  <span className="log-row__meta">
                    <span className="log-row__code">{row.meta.split(' · ')[0]}</span>
                    {' · '}
                    {row.meta.split(' · ')[1]}
                  </span>
                </div>
              ))}
            </div>

            <div className="panel__foot">
              <span>incoming from</span>
              <code>POST https://in.moosetools.app/9f3a</code>
            </div>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- tools */}
      <section className="section" id="tools">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">The toolkit</span>
              <h2 className="h2">What&apos;s inside</h2>
              <p className="lede">
                Each tool gets its own page, its own keyboard shortcuts and its own reason to
                exist. Nothing is bundled into a dashboard you have to learn.
              </p>
            </div>
            <Link href="/tools/" className="btn btn--ghost btn--sm">
              All {allTools.length} tools →
            </Link>
          </div>

          {previewGroups.map((group) => (
            <div className="tool-group" key={group.category}>
              <div className="tool-group__head">
                <h3 className="tool-group__title">{group.category}</h3>
                <span className="tool-group__note">{group.note}</span>
              </div>
              <div className="tool-grid">
                {group.items.map((tool) => (
                  <ToolCard key={tool.slug} tool={tool} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------- principles */}
      <section className="section">
        <div className="container principles">
          <div>
            <span className="eyebrow">Why &ldquo;Moose&rdquo;?</span>
            <h2 className="h2">Carries a lot. Doesn&apos;t need to be told twice.</h2>
            <p className="lede">
              A moose walks through terrain nothing else handles, and it has been doing that
              long before anyone wrote a framework for it. That is the bar we hold these tools
              to — boring, dependable, and still standing on Monday morning.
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
              <h2 className="h2">Free until you need a server</h2>
              <p className="lede">
                Pro exists for the things a browser cannot do alone: storing your templates,
                running background checks, receiving webhooks while you sleep.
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
            <h2 className="cta-band__title">Open a tool. Close the tab. Get on with it.</h2>
            <p className="cta-band__sub">
              No email, no cookie wall, no &ldquo;continue with Google&rdquo;. Just the tool.
            </p>
            <div className="cta-band__actions">
              <Link href="/tools/" className="btn btn--primary">
                Browse all tools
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