import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Changelog',
  description: 'What shipped on MooseTools, and when. No vanity releases.',
  path: '/changelog/',
});

const entries = [
  {
    date: '2026-12-18',
    title: 'Credits charge per crawl, history ages out, email is confirmed',
    body: 'A crawl batch now charges credits before it runs: five per manual or scheduled crawl, and a site with an empty balance is skipped instead of crawled. Single-page checks stay free and still do not spend anything. Old history is pruned on the plan\'s retention window — 30 days free, 90 Solo, 730 Agency — by a daily cleanup cron; stored share snapshots are kept because a sent link stays valid. New accounts confirm their email through a signed link before sign-in; if the mail provider is not configured, the flow falls back to direct confirmation instead of locking the account out. Checkout, white-label branding and emailed client reports remain on the roadmap.',
  },
  {
    date: '2026-12-18',
    title: 'Pro layer: watched sites, scheduled crawls, change diff',
    body: 'Paid accounts can add sites to a watched list and run a full-site crawl (up to the plan\'s page budget), reading the sitemap and internal links the same way the free sample does. Re-runs follow the plan\'s weekly or daily schedule, and each report compares against the previous crawl: issues fixed, issues still open, issues new this round, plus page score moves. The report page shows the per-page findings, a printable view, and CSV export on the Agency plan. Access is gated by the account\'s plan field; there is no checkout yet. White-label branding and emailed client reports are still on the roadmap, not shipped.',
  },
  {
    date: '2026-12-18',
    title: 'Dashboard: recent checks on your account',
    body: 'Signed-in visitors get a dashboard at /dashboard/: plan, credits, member date and last sign-in, plus a list of the page checks they ran, with score, grade, issue count and a re-check link. Checks are recorded only for accounts; anonymous page checks are still not stored as projects. The old /account/ link redirects to the dashboard.',
  },
  {
    date: '2026-12-18',
    title: 'Accounts: email + password sign-in, 25 credits on signup',
    body: 'The site now has a minimal account: register with an email and a password, and the account page shows the address, plan, credit balance and when you joined. Passwords are stored only as a scrypt hash, never in plaintext; a signed HttpOnly cookie keeps the 30-day session, is not readable by scripts, and is cleared on sign-out. Every new account starts with 25 credits, reserved for scheduled crawls. Single-page checks stay free and do not spend credits; the credit-spend hook is in place for the paid crawl later. The old email list stays separate for now.',
  },
  {
    date: '2026-12-17',
    title: 'Shared links are short again',
    body: 'A report with several findings produced a link long enough to be cut off by chat apps and email clients. Sharing now stores the snapshot and returns a /r/xxxxxxxx short link; the long URL still works as a fallback when the database is unavailable, and every old link keeps opening. The stored snapshot contains only the page URL, score and findings — no email or IP is attached, and the privacy page says so. The share endpoint is rate-limited like the other write endpoints.',
  },
  {
    date: '2026-12-17',
    title: 'The URL field on mobile no longer collapses',
    body: 'On narrow screens the input was shrinking to its content height because the flex basis was zero inside a vertical form, so the height rule was being overridden. It now keeps a comfortable 52px tap target, and the same fix applies to the ten-page sample form.',
  },
  {
    date: '2026-12-12',
    title: 'The site now checks itself, monthly',
    body: 'Every rule this site sells is a rule it used to break: a page that quietly starts returning 500, a sitemap entry pointing at a URL that no longer exists, a score drifting down because a template changed. Checking those by hand was on a list, and lists like that get skipped. A cron now runs the same ten-page scan against this domain on the first of each month, verifies every sitemap URL still answers, and only writes to the owner when something is off — a monthly "all good" email stops being read after the second one. Timeouts are reported separately from error codes, so a flaky network is not mistaken for a broken site. Also removed: a preview script that served a stale static export of a version that no longer exists.',
  },
  {
    date: '2026-12-12',
    title: 'Double opt-in, written but not armed',
    body: 'The subscribe flow now sends a signed confirmation link and only records a confirmation when someone clicks it — which matters because a list you cannot send to is not a list. The token is an HMAC of the address, so no column, no migration, and clicking twice does not refresh the timestamp. Arming it takes two environment variables (Resend key and a from-address); until then the form behaves exactly as before rather than promising an email it cannot send.',
  },
  {
    date: '2026-12-12',
    title: 'A free ten-page sample, and the quota is visible',
    body: 'One page tells you whether a page is fine. Ten tell you whether the template is. /sample/ reads the sitemap, picks ten URLs spread across it rather than the ten newest, runs the same checks, and reports the average with the worst page first. It also says which pages it skipped for time, instead of counting them as clean. While in there: the report now shows how many checks you have left this hour, which it had been computing and throwing away.',
  },
  {
    date: '2026-12-12',
    title: 'Three guides and three comparisons',
    body: 'The check pages document a single rule. /guides/ is about the decisions between them: the order to fix findings in, why canonical tags break on small sites, and why sitemap lastmod dates are usually a lie. /vs/ compares this against Screaming Frog, PageSpeed Insights and Ahrefs — including the paragraphs saying when you should use them instead, because a comparison that always ends in our favour is not worth reading.',
  },
  {
    date: '2026-12-12',
    title: 'lastmod comes from git now',
    body: 'The sitemap used to carry a hand-maintained table of dates, which worked until the first busy week. A script now asks git when each route\'s files last changed and writes lib/lastmod.json; the build reads that file. Missing routes fall back to a fixed date rather than to today, because a stale date is a smaller lie than a fresh one on every deploy. The 404 page was rewritten at the same time: it now knows which six checks exist and points at them, instead of using a message that only made sense for unshipped tools.',
  },
  {
    date: '2026-12-12',
    title: 'Cookieless page counts are on',
    body: 'Umami now records page views and four actions — a check started, a check finished, a result shared, an email submitted — with no cookie, no cross-site identifier and no fingerprint. The custom events carry what the check found (score, grade, issue count), never the domain you tested and never your address. The privacy page was updated in the same commit rather than after, which is the point of writing it that way.',
  },
  {
    date: '2026-12-12',
    title: 'The privacy policy now describes this site',
    body: 'The old page was written as if accounts, Stripe and scheduled crawls already existed, and it never mentioned the one thing actually being collected: the email list. It has been rewritten around what is true today — an optional address, a salted hash of your IP on the form, hourly rate-limit counters keyed on a truncated hash rather than the address, and host logs. A new section lists what is not built yet, with a promise that this page changes before any of it goes live. Rate-limit buckets were switched to hashed keys at the same time, so the sentence about never storing addresses is not aspirational.',
  },
  {
    date: '2026-12-12',
    title: 'Dropped our own FAQ markup',
    body: 'The homepage carried FAQPage JSON-LD, and the structured-data checker on this site points out that Google retired FAQ rich results for ordinary sites in 2023. A tool that sells advice on being indexed should not trip its own check. The visible FAQ stays — it is written for people, and answer engines read HTML fine without help — but the markup is gone.',
  },
  {
    date: '2026-12-12',
    title: 'Shared links get a preview card',
    body: 'A shared result used to land in Slack as a naked URL with four hundred characters of base64 after it. The card is now drawn on demand from the report inside the link — the host, the score, the grade and the severity counts, 1200×630, cached forever because the link never changes. A broken link falls back to the site card instead of an empty frame.',
  },
  {
    date: '2026-12-12',
    title: 'Limits that hold across instances',
    body: 'The hourly cap used to live in each server process, which on a serverless platform means a script spread over ten instances gets ten times the allowance. The count now lives in Postgres behind a single atomic upsert, alongside a whole-site ceiling so one distributed script cannot spend the month of function time in an afternoon. If the counter is ever unreachable, checks keep running: a rate limiter that turns a database hiccup into a total outage is a worse trade than letting twenty extra checks through.',
  },
  {
    date: '2026-12-12',
    title: 'Every report now leads somewhere',
    body: 'A finished report used to point only at the pricing page, which is a dead end for anyone not ready to pay. Both the live report and the shared page now list the six single-purpose checkers, and the link carries the domain you just tested, so the next check starts on its own.',
  },
  {
    date: '2026-12-12',
    title: 'Shareable result links',
    body: 'Every report now has a Copy link button. The report is compressed into the URL itself, so there is no account, no database row and nothing that expires — open it in a year and it still reads. A typical page comes out around 400 characters. Shared reports are marked noindex: they are for the client you sent it to, not for search results.',
  },
  {
    date: '2026-12-12',
    title: 'An email list that does not lie',
    body: 'One optional field on the report, the shared page and the pricing page, for people who want the scheduled crawl when it exists. Addresses go into our own Postgres rather than a form service, repeats are ignored instead of duplicated, and IPs are stored only as a salted hash, or not at all. If the store is not configured the form says so and gives you an address to write to — a form that silently swallows an address is worse than one that admits it is not ready.',
  },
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