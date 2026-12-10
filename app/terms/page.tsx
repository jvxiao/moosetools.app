import type { Metadata } from 'next';
import { site } from '@/lib/site';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Terms of Service',
  description:
    'The terms that govern use of MooseTools: what you may do with the tools, what we promise, and what we do not promise.',
  path: '/terms/',
});

export default function TermsPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Legal</span>
          <h1 className="page-head__title">Terms of service</h1>
          <p className="page-head__sub">
            Plain language where possible. If something here is unclear, email us before you rely
            on it.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="prose">
          <p className="prose__meta">Last updated: 6 December 2026</p>

          <h2>1. Agreement</h2>
          <p>
            By using {site.domain} you agree to these terms. If you do not, do not use the
            service. We may update these terms; material changes are announced in the changelog.
          </p>

          <h2>2. What you may do with the tools</h2>
          <p>
            You may use the free tools for personal and commercial work, including paid client
            projects. Input you provide and output you generate are yours. We claim no ownership
            over either.
          </p>

          <h2>3. Acceptable use</h2>
          <ul>
            <li>Do not use the service to break the law, infringe rights, or process data you are not entitled to process.</li>
            <li>Do not point the checker or a crawl at domains you do not own or have written permission to audit. Full-site crawls require domain verification for exactly this reason.</li>
            <li>Do not attempt to overload the service, crawl at volume, or circumvent rate limits. Free checks are limited to 30 per hour per address.</li>
            <li>Do not resell the service as a white-label product without a written agreement.</li>
          </ul>
          <p>
            We may suspend accounts that put the service or other users at risk, and will tell you
            why unless legally prevented from doing so.
          </p>

          <h2>4. Plans, billing and refunds</h2>
          <p>
            Paid plans are billed in advance through Stripe, monthly or annually, and renew
            automatically until cancelled. Cancel any time; access continues to the end of the
            paid period. Refunds are available within 14 days of a charge, no questions asked.
            Prices may change with at least 30 days notice before your next renewal.
          </p>

          <h2>5. Availability</h2>
          <p>
            Free page checks run on demand and are expected to be highly available. Scheduled
            crawls depend on infrastructure we do not fully control — the target site, the network
            between us, and our queue. They are provided without a formal uptime guarantee. If a
            crawl fails we retry it once and tell you in the app rather than silently skipping a
            week.
          </p>

          <h2>6. No warranty</h2>
          <p>
            The service is provided &ldquo;as is&rdquo;, without warranties of any kind, express
            or implied, including fitness for a particular purpose. Always keep your own copy of
            anything important. A formatter is not a backup strategy.
          </p>

          <h2>7. Limitation of liability</h2>
          <p>
            To the maximum extent permitted by law, {site.name} is not liable for indirect,
            incidental or consequential damages, or for lost profits or data. Our total liability
            for any claim is limited to the amount you paid us in the twelve months preceding it.
          </p>

          <h2>8. Termination</h2>
          <p>
            You may stop using the service at any time and delete your account. We may terminate
            accounts that materially breach these terms, with notice where practical.
          </p>

          <h2>9. Governing law</h2>
          <p>
            These terms are governed by the laws of the jurisdiction in which {site.name} is
            registered, without regard to conflict-of-law rules. Nothing here removes rights you
            have as a consumer under mandatory local law.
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