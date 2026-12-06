import Link from 'next/link';
import type { Metadata } from 'next';
import { PlanCard } from '@/components/PlanCard';
import { plans } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Free forever for core tools. Pro from $4.99/month for cloud sync, batch processing and uptime monitoring. Cancel in two clicks.',
  alternates: { canonical: '/pricing/' },
};

const pricingFaq = [
  {
    q: 'Do you charge per tool?',
    a: 'No. One subscription covers every tool on the site, including the ones we ship later. We are not going to sell you twelve micro-subscriptions.',
  },
  {
    q: 'What happens to my data if I cancel?',
    a: 'Nothing is held hostage. Templates and history stay readable for 30 days, and there is an export button that dumps everything as JSON while you are still subscribed.',
  },
  {
    q: 'Which payment methods do you accept?',
    a: 'All major cards through Stripe. No PayPal at launch — it adds a support burden that a two-person team cannot carry well.',
  },
  {
    q: 'Is there regional pricing?',
    a: 'Yes. Stripe Adaptive Pricing adjusts the local amount at checkout based on purchasing power, so the price is not a flat USD conversion everywhere.',
  },
  {
    q: 'Refunds?',
    a: 'Full refund within 14 days, no questions and no exit survey. Email support and it is done.',
  },
];

export default function PricingPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Pricing</span>
          <h1 className="page-head__title">Free until you need a server</h1>
          <p className="page-head__sub">
            Every browser-based tool is free and stays free. Pro pays for the parts that need
            storage, a clock and an inbox — the unglamorous infrastructure behind a tool that
            works while you are asleep.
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

          <p
            className="mono"
            style={{ marginTop: 24, fontSize: 12.5, color: 'var(--dim)' }}
          >
            Prices in USD. Billed through Stripe. Cancel any time — access runs to the end of the
            paid period.
          </p>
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
            <h2 className="cta-band__title">Not sure yet? Use it free for a month.</h2>
            <p className="cta-band__sub">
              There is no trial countdown on the free tier — it just keeps working.
            </p>
            <div className="cta-band__actions">
              <Link href="/tools/" className="btn btn--primary">
                Start free
              </Link>
              <Link href="mailto:support@moosetools.app" className="btn btn--ghost">
                Ask a question
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}