# MooseTools.app

Page checks for people who ship sites for other people. Built with Next.js 15 (App Router).

The marketing pages are statically rendered; exactly one route runs on demand — `POST /api/check`,
which fetches the URL you paste and scores the HTML the server actually sends.

## Commands

```bash
npm install
npm run dev         # http://localhost:3000
npm run dev:fresh   # same, after wiping .next
npm run build       # production build
npm run start       # serve the build
npm run clean       # delete .next
npm run test:engine # parse + rules + score + share-link tests (71 cases, no network)
```

`.next` holds two layouts that cannot coexist: a production build writes `BUILD_ID` and
`export-marker.json` but no `middleware-manifest.json`, while `next dev` needs
`middleware-manifest.json` and `next-font-manifest.json`. Run `npm run clean` when switching
between `build` and `dev`, or the dev server dies on `MODULE_NOT_FOUND` and every page answers 500.

## Environment variables

All optional. Nothing here is required to build or run; each one switches a feature on.

| Variable | What it does | Where to get it |
|---|---|---|
| `GOOGLE_SITE_VERIFICATION` | adds the Google `<meta>` tag | Search Console → HTML tag method |
| `BING_SITE_VERIFICATION` | adds `msvalidate.01` | Bing Webmaster |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | loads Plausible and enables `track()` custom events | plausible.io (or self-hosted) |
| `NEXT_PUBLIC_CF_BEACON` | loads Cloudflare Web Analytics, pageviews only | Cloudflare dashboard |
| `SUPABASE_URL` | where subscriber emails are stored | Supabase → Project settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | server-side key for that write, **never** `NEXT_PUBLIC_`; `SUPABASE_SERVICE_KEY` is accepted too | same page (secret key) |
| `SUBSCRIBE_IP_SALT` | salt for the stored IP hash; omit and no IP is stored | any random string |
| `SUBSCRIBE_WEBHOOK_URL` | fallback when there is no database | Formspree / Buttondown / Zapier |

Set **one** analytics provider. Both at once double-counts every visitor.

Email capture has two interchangeable backends and checks them in this order: Supabase, then
the webhook. With neither, `POST /api/subscribe` answers `503 not-configured` on purpose and the
form tells the visitor to email instead — a form that silently accepts an address nothing stores
is worse than a form that admits it is not ready.

```bash
# local check of the whole subscribe path, no database needed
SUBSCRIBE_WEBHOOK_URL=http://127.0.0.1:4400 npm run start
```

`next.config.mjs` no longer sets `output: 'export'`. The checker needs a server to fetch the
target page, so a pure static host is not enough any more.

## Deploy

| Host | Setting |
|---|---|
| Vercel | Zero config. `next build`, functions deploy automatically |
| Netlify | Next.js runtime plugin; `/api/check` becomes a function |
| Self-hosted | `npm run build && npm run start` behind a TLS proxy |

**Cloudflare Pages and GitHub Pages no longer work as-is** — they serve static files only, and the
check would have nowhere to run. If you want edge hosting later, split the API into a separate
worker; do not delete the route.

After the first deploy: add the domain, verify HTTPS, then set the HSTS header at the edge
(`Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`). Redirect `www` → apex
with a 301.

## Structure

```
app/
  layout.tsx                  metadata, JSON-LD (WebSite + SoftwareApplication + offers), shell
  page.tsx                    landing page
  globals.css                 design tokens + all component styles (no Tailwind, no CSS-in-JS)
  site-audit/page.tsx         free single-page check
  r/page.tsx                  shared result — decodes the report out of ?d=, no storage
  api/check/route.ts          POST /api/check → JSON audit result (nodejs runtime)
  api/inspect/[kind]/route.ts GET /api/inspect/<kind>?url= → one single-purpose check
  api/subscribe/route.ts      POST /api/subscribe → Supabase insert, or SUBSCRIBE_WEBHOOK_URL
  check/[kind]/page.tsx       six static pages from generateStaticParams (robots, sitemap,
                              redirect, hreflang, schema, og)
  tools/page.tsx              check index
  tools/json-formatter/       browser-only JSON tool
  pricing/ about/ changelog/  marketing pages
  dashboard/page.tsx          signed-in workspace (sites, crawls, history, account)
  admin/page.tsx              owner-only panel: product stats + user management (404 for everyone else)
  api/admin/users/route.ts    GET list / PATCH plan, credits, confirmation, admin flag
  privacy/ terms/             legal pages
  sitemap.ts robots.ts        generated → /sitemap.xml, /robots.txt
components/
  Nav.tsx Footer.tsx          shell
  SiteAudit.tsx               client component: form, fetch, report rendering, share link
  SharedReport.tsx            client component behind /r/
  SubscribeForm.tsx           email capture, used on three pages
  Analytics.tsx TrackView.tsx analytics loader + per-page custom event
  Inspector.tsx               client component for the six single-purpose checks
  DashboardShell.tsx          signed-in workspace shell
  AdminShell.tsx              admin panel shell: overview charts + user table
  ToolCard.tsx PlanCard.tsx   shared cards
lib/
  html.ts                     tolerant HTML extraction (no cheerio, no jsdom)
  rules.ts                    the 10 checks, each with why + fix copy
  score.ts                    health score
  audit.ts                    fetch chain, SSRF guard, link probing, orchestration
  share.ts                    gzip + base64url snapshot in a URL, no database
  db.ts                       subscriber insert via PostgREST + IP hashing
  analytics.ts                track(), the only place that touches the analytics global
  ratelimit.ts                one shared bucket for /api/check and /api/inspect/*
  inspect/core.ts             shared types, fetchText (one retry), SSRF normalisation
  inspect/{robots,sitemap,redirect,hreflang,schema,og}.ts   one file per check
  inspect/index.ts            orchestration + the copy for each page
  site.ts / tools.ts / plans.ts
  admin.ts                    /admin data access + requireAdmin (server only)
  admin-stats.ts              pure roll-ups: day buckets, plan mix, host ranking
tests/
  engine.test.cjs             plain node asserts, run against compiled lib/*.js
supabase/
  migrations/                 moose_-prefixed schema; run in the SQL editor
```

## The six single-purpose checks

One shape, one renderer. Every inspector returns
`{ kind, target, headline, headlineLabel, state, findings, facts, steps?, sample?, card? }`,
so `components/Inspector.tsx` draws all six without branching. `state` is derived, never set:
any `fail` makes the whole check `fail`, else any `warn` makes it `warn`.

| kind | scope | what it actually reads |
| --- | --- | --- |
| `robots` | domain | `https://host/robots.txt` — groups, directives, sitemap line, blocked assets |
| `sitemap` | domain | `Sitemap:` from robots.txt, else `/sitemap.xml`; parses, then HEADs 8 URLs |
| `redirect` | page | manual redirect walk, 6 hops max, records every status and destination |
| `hreflang` | page | `link[rel=alternate][hreflang]` plus the canonical, for the four fatal bugs |
| `schema` | page | every `application/ld+json` block, walked through `@graph` |
| `og` | page | `og:*` / `twitter:*`, then downloads the image to read its real dimensions |

Two things worth knowing before editing them:

- The OG image dimension reader parses PNG / JPEG SOF0 / GIF / WebP headers by hand
  (`imageSize` in `lib/inspect/og.ts`). No `sharp`, no image decoding, ~40 lines.
- `fetchText` retries once on a network error *and* once on a timeout. Without it, a
  flaky TLS handshake surfaced as `fetch-failed` and looked like the site being down.
  Total budget still fits inside `maxDuration = 30`.

## How the checker works

1. **Normalise and vet the URL.** Reject non-http(s), private IPs, `localhost`, `*.local`,
   single-label hostnames, IPv6 literals, and any port other than 80/443. This is an SSRF guard,
   not a nicety.
2. **Fetch with redirects manual**, up to 4 hops, 9 s budget, 3 MB cap, one retry on a network
   error. The redirect chain is kept because hop count is one of the findings.
3. **Strip `<script>`, `<style>` and inline `<svg>` before scanning** — otherwise a string like
   `var s = "<h1>"` becomes a phantom heading. JSON-LD is extracted *before* the strip, since it
   lives inside `<script>`.
4. **Probe up to 12 internal links** with HEAD (falling back to GET on 405/501), 6 s total budget.
   Connection failures are not reported as dead links — that is usually the target rate-limiting us.
5. **Score.** `100 − 2.2 × Σ(weight × min(count, 3))`, weights high 3 / medium 2 / low 1. A rule
   that fires 80 times counts as 3, so one systemic problem cannot zero the page. The formula is
   printed on the result page; it is not a black box.
6. **Limits, stated in the UI.** No JavaScript rendering. Free checks store nothing. Rate limit is
   30 per hour per address, in-process, per instance — deliberately crude until there is a KV.

## Growth of the rule set

Each rule is one `if` in `lib/rules.ts` returning `{ id, label, severity, detail, why, fix, examples }`.
`id` is the diff key later, so never reuse an id for a different meaning.

## Design system

Single dark theme, no toggle. Tokens at the top of `app/globals.css`:

- `--bg #08090b`, `--surface #0e1013` — near-black, deliberately flat
- `--ink #edeef0`, `--muted #94989f` — body text hierarchy
- `--accent #e8a54b` — the only accent, used sparingly for CTAs and the logo
- `--moss #8aa57e` — status green; `--danger #e8705f` — high severity
- Type: system sans stack + `ui-monospace` for labels, badges, and all tool UI

No web fonts. First-load JS on the check page is ~108 kB.

## Share links

`/r/?d=…` carries an entire report inside the URL: gzipped JSON, base64url, roughly 400–900
characters for a normal page. Nothing is written to disk, which is why the free tier can promise
"we store nothing" and still let a freelancer paste a result into a client chat.

`lib/share.ts` sends only what the page renders — score, grade, counts, and up to 8 issues with
`id / label / severity / detail`. The `why` and `fix` copy is not carried; it is fixed text that
belongs to the rule, not to this particular page. Details are truncated at 180 characters, and
`MAX_ENCODED` rejects anything over 4 KB before decoding.

Two format versions exist so links degrade instead of breaking: `1` is uncompressed, `2` is gzip.
The encoder prefers `2` and falls back to `1` where `CompressionStream` is missing.

`/r/` is `noindex` and disallowed in `robots.txt`. Shared snapshots are for one reader, not for
the index.

## What is stubbed

- **Checkout** — paid CTAs open a mailto, not Stripe. Wire Checkout Sessions before charging anyone.
- **Accounts, scheduled crawls, diffs, PDF** — the paid half. Not built yet; see `docs/产品方案-v1.md`.
- **Analytics is off by default** — correct until `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` or
  `NEXT_PUBLIC_CF_BEACON` is set. Events are queued on `window.__mt` either way, so you can watch
  the funnel in the console before paying for anything.

## Local dev gotcha

If the machine sits behind a local HTTP proxy (Clash, sing-box, corporate MITM), Node's built-in
`fetch` ignores the system proxy and connects directly. Symptom:

```
TypeError: fetch failed | cause: Client network socket disconnected before secure TLS connection was established
```

The API returns `fetch-failed` because of it — that is the network, not the code. Test against a host
that resolves directly, or point the checker at a staging server. Production egress has no such proxy.

## Notes on the domain

`.app` cannot be served over plain HTTP at all — browsers refuse:

- `http://moosetools.app` fails instead of redirecting; do not plan an HTTP→HTTPS redirect.
- Local dev must use `localhost` (allowed) — never a LAN IP over http.
- Any staging subdomain needs a valid certificate too.