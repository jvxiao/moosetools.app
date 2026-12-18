import Link from 'next/link';
import type { Metadata } from 'next';
import { site } from '@/lib/site';
import { pageMeta } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  title: 'Privacy Policy',
  description:
    'What MooseTools actually stores today: an optional email list, a signed session cookie, short-lived rate-limit counters, cookieless page counts, and server logs. No advertising pixels, no cross-site tracking.',
  path: '/privacy/',
});

/**
 * 这一页的写法有个约束：只写现在成立的事。
 *
 * 上一版是按“付费层已经上线”写的——账号、Stripe、全站爬取全都用现在时描述，
 * 实际一个都不存在；同时漏掉了唯一在收的东西（邮箱列表）。两种错都致命：
 * 写了不存在的数据收集，会吓跑本来愿意留邮箱的人；漏写真实存在的那张表，
 * 是一句可以被截图的事实错误。
 *
 * 所以第 8 节专门列出“还没做的事”，并在它们上线前先说清楚。
 */
export default function PrivacyPage() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="eyebrow">Legal</span>
          <h1 className="page-head__title">Privacy policy</h1>
          <p className="page-head__sub">
            Short version: the check runs and the page you tested is not stored. The only thing you
            can hand us is an email address, and you can make us delete it in one message. Traffic
            is counted without cookies.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="prose">
          <p className="prose__meta">Last updated: 18 December 2026</p>

          <h2>1. Who we are</h2>
          <p>
            {site.name} operates {site.domain}. For any privacy question or request, email{' '}
            <a href={`mailto:${site.email}`}>{site.email}</a>. There is no company behind this site
            other than the person who runs it, and there is no data protection officer to escalate
            to.
          </p>

          <h2>2. What we collect today</h2>
          <ul>
            <li>
              <strong>Counts, not people.</strong> Page views and a handful of named actions, held by
              Umami without cookies or identifiers. Section 4 says exactly what is in them.
            </li>
            <li>
              <strong>The email list.</strong> One optional field, on the report, the shared page
              and the pricing page. If you use it we store: the address, the page you submitted
              from, the URL you were checking, and the timestamp. If you click the confirmation link we mail
              you, that click adds one field: when it happened. Nothing else. Repeats are ignored
              rather than duplicated, so the list cannot show how often you came back.
            </li>
            <li>
              <strong>Your account, if you sign in.</strong> We store the address, a scrypt hash of
              your password (never the plaintext), the time you last signed in, your plan and your
              credit balance. Signed-in checks also keep a short history of the pages you ran: URL,
              host, score, grade, issue count and status. Watched sites and their crawl batches are
              stored the same way — each crawl keeps page URLs, scores, grades and the findings per
              page — so a report can be reopened and compared against the previous one. Nothing about
              the raw HTML is saved; the record is the summary listed above.
            </li>
            <li>
              <strong>A salted hash of your IP, for the email form only.</strong> Used to tell a
              person from a script. It is a SHA-256 of the address with a secret salt, truncated —
              the address itself is never written down, and without the salt the hash is not
              reversible. If no salt is configured we store nothing at all rather than a hash that
              can be enumerated.
            </li>
            <li>
              <strong>Rate-limit counters.</strong> Two numbers per hour: how many checks one client
              has run, and how many the site has run in total. The per-client counter is keyed on a
              truncated SHA-256 of your IP, never on the address. Rows are pruned within two hours.
            </li>
            <li>
              <strong>Server logs.</strong> Our host records the request path, timestamp, user agent
              and IP for every request, as every web server does. We use them for abuse prevention
              and debugging, and they age out on the host&rsquo;s retention schedule.
            </li>
          </ul>

          <h2>3. What we do not collect</h2>
          <p>
            The page you submit is fetched by our server, analysed in memory and discarded. It is
            not saved as a project, not queued for later, and not attached to your email address if
            you also left one. For signed-in visitors the saved record is the summary listed in
            section 2 — URL, score, grade, findings — never the fetched HTML. A shared result is
            either carried entirely inside its own URL (the compressed report in the link), or, when
            the short link is used, stored as a snapshot in our database so the link stays short.
            The stored snapshot contains only the page URL, score and findings — no email address,
            no IP address, and no account is attached to it.
          </p>
          <p>
            We never store your password in plaintext — only a scrypt hash. No payment details, no
            advertising pixels, no cross-site tracking, no fingerprinting, no data sold or rented
            to anyone.
          </p>

          <h2>4. Cookies and analytics</h2>
          <p>
            The only first-party cookie is a signed session cookie set when you sign in. It holds a
            signed token that identifies your address; it is HttpOnly, not readable by scripts,
            lasts 30 days, and is cleared when you sign out. It is not used for advertising or
            cross-site tracking. Every other page sets no cookies, so there is no consent banner.
          </p>
          <p>
            Traffic is measured with Umami, a cookieless analytics service. It records the page URL,
            the page you arrived from, and coarse browser, operating system, device type and
            country. It sets no cookies, does not follow you to other sites, and does not
            fingerprint the device. Alongside page views, a short list of actions is counted: a check
            started, a check finished, a sample scan started and finished, a result shared, and an
            email submitted.
          </p>
          <p>
            Those events carry no address of yours and no address of the site you tested — the
            finished-check event carries only the score, the grade and the number of issues found.
            We keep this because the alternative is shipping blind: knowing that a hundred people
            ran a check and four shared the result is the difference between fixing the copy and
            guessing at it.
          </p>

          <h2>5. Who processes it</h2>
          <p>
            Processors only, and only what is necessary: our hosting provider serves the site and
            runs the checker, our database provider stores the email list and account records, and
            Umami Cloud stores
            the page-view counts described above. The database instance is shared with a separate
            product we operate; the tables are separate, access is server-side only, and no records
            are joined across the two.
          </p>
          <p>
            There is no email marketing platform connected yet — if one is added, it will be named
            here first.
          </p>

          <h2>6. Retention and deletion</h2>
          <p>
            Email addresses are kept until you unsubscribe or ask us to delete them. Either way it
            happens within 30 days, and we will confirm by reply. Check and crawl history is kept
            until you ask us to remove it. Rate-limit counters expire in hours; server logs follow
            the host&rsquo;s retention. There is no backup of the email table kept anywhere else.
          </p>

          <h2>7. Your rights</h2>
          <p>
            Depending on where you live you may have the right to access, correct, export or delete
            your personal data, and to object to certain processing. Email us and we will action it
            within 30 days. Because the only record we hold is an email address plus the page it came
            from, most requests will resolve into a single line of text.
          </p>

          <h2>8. What is not built yet</h2>
          <p>
            Paid checkout and payment processing, white-label branding (your logo, colours,
            signature) and reports emailed straight to your client do not exist today. Accounts,
            check history and watched-site crawl reports are live and described above; the{' '}
            <Link href="/pricing/">pricing page</Link> lists the paid plans as something you can
            request access to, not as a working checkout. Anything that would collect more than this
            page currently describes will be written here <em>before</em> it goes live, and the
            change will be listed in the <Link href="/changelog/">changelog</Link>.
          </p>

          <h2>9. Children</h2>
          <p>
            The service is not directed at anyone under 16, and we do not knowingly collect data
            from them.
          </p>

          <h2>10. Changes and contact</h2>
          <p>
            Material changes are announced in the changelog and, for anyone on the list, by email
            before they take effect. The date at the top of this page is the date of the last
            change.
          </p>
          <p>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
        </div>
      </div>
    </>
  );
}