import Link from 'next/link';
import type { Metadata } from 'next';
import { site } from '@/lib/site';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Privacy Policy',
  description:
    'What MooseTools stores, what it never sees, and how to get your data out. Browser-based tools never upload your payloads.',
  path: '/privacy/',
});

export default function PrivacyPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Legal</span>
          <h1 className="page-head__title">Privacy policy</h1>
          <p className="page-head__sub">
            Short version: browser tools never upload your data, server tools say so on their own
            page, and nothing is sold or shared.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="prose">
          <p className="prose__meta">Last updated: 6 December 2026</p>

          <h2>1. Who we are</h2>
          <p>
            {site.name} operates {site.domain}. For any privacy question or request, email{' '}
            <a href={`mailto:${site.email}`}>{site.email}</a>.
          </p>

          <h2>2. Data that never leaves your browser</h2>
          <p>
            Tools marked as running locally — including the JSON formatter — process your input
            inside the browser tab. That content is not transmitted to us, not logged, and not
            stored. Closing the tab discards it.
          </p>

          <h2>3. Data we do receive</h2>
          <ul>
            <li>
              <strong>Account data</strong> — if you create one: email address, hashed password,
              and billing identifiers from Stripe. Used to authenticate you and manage your
              subscription.
            </li>
            <li>
              <strong>URLs you submit for checking</strong> — the checker fetches the page from
              our server, on your behalf, and analyses the HTML it gets back. Free checks are not
              saved as projects and the result is not stored after it is returned to your browser.
            </li>
            <li>
              <strong>Crawl data for verified sites</strong> — for scheduled full-site crawls we
              store the domain, the pages found, and the findings, so we can show you history and
              a diff. The domain must be verified by DNS record or a file in its root before
              anything is crawled. Deleting the project deletes the crawl data.
            </li>
            <li>
              <strong>Operational logs</strong> — IP address, user agent and request path, kept
              for up to 30 days for abuse prevention and debugging.
            </li>
            <li>
              <strong>Payment data</strong> — handled entirely by Stripe. We never see or store
              full card numbers.
            </li>
          </ul>

          <h2>4. Cookies</h2>
          <p>
            We use a single session cookie for authentication and, if you subscribe, a Stripe
            cookie for checkout. No advertising cookies, no cross-site tracking, no third-party
            analytics on tool pages. That is why there is no consent banner — there is nothing to
            consent to.
          </p>

          <h2>5. Who we share with</h2>
          <p>
            Processors only, and only what is necessary: Stripe (payments), our hosting provider
            (serving the site and running background checks), and our email provider (transactional
            mail). No data is sold, rented or shared with advertisers.
          </p>

          <h2>6. Retention and deletion</h2>
          <p>
            Account data is kept while your account exists. Delete the account and it is removed
            within 30 days, except records we must keep for tax and accounting purposes. Server
            tool payloads expire on the schedule stated on each tool page.
          </p>

          <h2>7. Your rights</h2>
          <p>
            Depending on where you live, you may have the right to access, correct, export or
            delete your personal data, and to object to certain processing. Email us and we will
            action it within 30 days. Pro users can export everything as JSON from the billing
            page at any time.
          </p>

          <h2>8. Children</h2>
          <p>
            The service is not directed at anyone under 16, and we do not knowingly collect data
            from them.
          </p>

          <h2>9. Changes</h2>
          <p>
            Material changes will be announced in the <Link href="/changelog/">changelog</Link> and
            by email to registered users before taking effect.
          </p>

          <h2>10. Contact</h2>
          <p>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        </div>
      </div>
    </>
  );
}