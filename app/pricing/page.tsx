import Link from 'next/link';
import type { Metadata } from 'next';
import { PlanCard } from '@/components/PlanCard';
import { SubscribeForm } from '@/components/SubscribeForm';
import { TrackView } from '@/components/TrackView';
import { plans } from '@/lib/plans';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Pricing — free page checks, $19 for the whole site',
  description:
    'Every page check is free and stays free. Solo is $19/month for full-site crawls, weekly re-runs, diffs and PDF reports. Agency is $49/month with white-label reports.',
  path: '/pricing/',
  image: '/og/pricing.png',
});

const rows: { label: string; free: string; solo: string; agency: string }[] = [
  { label: 'Single-page checks', free: 'Unlimited', solo: 'Unlimited', agency: 'Unlimited' },
  { label: 'Sites', free: '—', solo: '10', agency: '50' },
  { label: 'Pages per crawl', free: '1', solo: '500', agency: '500' },
  { label: 'Scheduled re-runs', free: '—', solo: 'Weekly', agency: 'Daily' },
  { label: 'Diff against last crawl', free: '—', solo: '✓', agency: '✓' },
  { label: 'PDF report', free: '—', solo: 'No watermark', agency: 'White-label' },
  { label: 'Report emailed to client', free: '—', solo: '—', agency: '✓' },
  { label: 'History kept', free: '—', solo: '90 days', agency: '24 months' },
  { label: 'CSV export', free: '—', solo: '—', agency: '✓' },
];

const pricingFaq = [
  {
    q: 'What counts as a site?',
    a: 'One domain, including its subdomains up to one level. A client site on a custom domain plus their staging domain is two sites.',
  },
  {
    q: 'What happens if a crawl needs more than 500 pages?',
    a: 'It stops at 500 and tells you so. That is deliberate: past 500 pages you are usually auditing a large site with a large site’s problems, and a $19 tool will not do it justice. Ask us before you buy more.',
  },
  {
    q: 'Do you charge per tool?',
    a: 'No. One subscription covers every checker on the site, including the ones we ship later.',
  },
  {
    q: 'Can I resell the reports?',
    a: 'Yes, that is what Agency is for. Put your own logo and colours on it and send it as your own deliverable. We do not contact your clients.',
  },
  {
    q: 'What happens to my data if I cancel?',
    a: 'Nothing is held hostage. Crawl history stays readable for 30 days after the plan lapses, and there is an export button that dumps everything as CSV while you are still subscribed.',
  },
  {
    q: 'Refunds?',
    a: 'Full refund within 14 days, no questions and no exit survey. Email support and it is done.',
  },
  {
    q: 'Invoices and DPAs?',
    a: 'Invoices are issued through Stripe and are downloadable from the billing page. Agency includes a data processing agreement on request — most agencies need one before they can put a client’s URL into someone else’s tool.',
  },
];

export default function PricingPage() {
  return (
    <>
      <TrackView name="pricing_view" />
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Pricing</span>
          <h1 className="page-head__title">Free until the site is bigger than a page</h1>
          <p className="page-head__sub">
            The paywall sits at site size, not at feature count. Everything you can learn about a
            single page is free, forever, without an account. The paid plans exist for the part
            that needs a clock, a database and an inbox.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="plans">
            {plans.map((plan) => (
              <PlanCard key={plan.id} plan={plan} />
            ))}
          </div>

          <p className="mono" style={{ marginTop: 24, fontSize: 12.5, color: 'var(--dim)' }}>
            Prices in USD. Billed through Stripe. Cancel any time — access runs to the end of the
            paid period. Checkout opens with the first crawl release; until then, both paid
            buttons reach a human and we set accounts up by hand.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Side by side</span>
              <h2 className="h2">Where the line actually sits</h2>
            </div>
          </div>

          <div className="compare-wrap">
            <table className="compare">
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Free</th>
                  <th scope="col">Solo</th>
                  <th scope="col">Agency</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    <td>{row.free}</td>
                    <td>{row.solo}</td>
                    <td>{row.agency}</td>
                  </tr>
                ))}
                <tr className="compare__price">
                  <th scope="row">Price</th>
                  <td>$0</td>
                  <td>$19 / mo</td>
                  <td>$49 / mo</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="eyebrow">Billing questions</span>
              <h2 className="h2">The fine print, in plain words</h2>
            </div>
          </div>

          <div className="faq">
            {pricingFaq.map((item) => (
              <details className="faq__item" key={item.q}>
                <summary>{item.q}</summary>
                <div className="faq__answer">{item.a}</div>
              </details>
            ))}
          </div>

          <div className="cta-band" style={{ marginTop: 56 }}>
            <h2 className="cta-band__title">Not sure yet? Run a check first.</h2>
            <p className="cta-band__sub">
              There is no countdown on the free tier — it just keeps working, one page at a time.
            </p>
            <div className="cta-band__actions">
              <Link href="/site-audit/" className="btn btn--primary">
                Check a page
              </Link>
              <Link href="mailto:support@moosetools.app" className="btn btn--ghost">
                Ask a question
              </Link>
            </div>
          </div>

          <SubscribeForm context="pricing" />
        </div>
      </section>
    </>
  );
}