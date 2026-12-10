import type { Kind } from './core';

/**
 * 六个检查页的正文。刻意不做成营销段落：每条都是「怎么自己验一遍 + 这条检查会报什么 +
 * 我们每周都会遇到的两个案例」。工具页要排上去，靠的是别人搜问题时能在这里找到答案。
 */
export type KindGuide = {
  /** 复制就能跑的验证命令 */
  curl: string;
  /** 手查时看什么 */
  manual: { title: string; body: string }[];
  /** 这条检查覆盖的判定项，短句 */
  flags: string[];
  /** 真实案例，两个 */
  cases: { title: string; body: string }[];
};

export const GUIDES: Record<Kind, KindGuide> = {
  robots: {
    curl: 'curl -s https://example.com/robots.txt | head -60',
    manual: [
      {
        title: 'Look for a blanket Disallow',
        body: 'One `Disallow: /` under `User-agent: *` removes the entire site from the index while every page still loads perfectly in a browser. It is almost always a staging block that was committed and never removed.',
      },
      {
        title: 'Check what is disallowed beyond paths',
        body: '`Disallow: /*.css`, `/*.js` or `/_next/` stops Googlebot fetching the files it needs to render the page. It does not stop the page being indexed — it just gets graded on raw HTML, which is how a perfectly good site ranks like a 2009 one.',
      },
      {
        title: 'Confirm the Sitemap line exists',
        body: 'A `Sitemap: https://example.com/sitemap.xml` line is the only place a crawler is told where the file is without having to guess the conventional path. It costs one line.',
      },
    ],
    flags: [
      'File missing entirely (404 means allow-all, which is fine but silent)',
      'A 5xx response, which some crawlers read as “block everything for a while”',
      'robots.txt returning an HTML page because of an SPA rewrite',
      'Blanket disallow, or disallow with allow exceptions',
      'Render-blocking assets blocked',
      'No Sitemap declaration',
      'crawl-delay set (Google has ignored it since 2019)',
    ],
    cases: [
      {
        title: 'The staging rule that shipped',
        body: 'A site goes live Monday. By Friday the client reports zero traffic from Google. The deploy copied `robots.txt` from staging, which disallowed everything. Nothing in the browser looked wrong, so nobody checked.',
      },
      {
        title: 'The AI crawler block nobody remembered',
        body: 'Someone added `User-agent: GPTBot / Disallow: /` in 2024 and then a second block for four more agents. It is a legitimate choice, but it should be a decision, not an archaeological find. This check lists every named agent so you can see what you agreed to.',
      },
    ],
  },

  sitemap: {
    curl: 'curl -s https://example.com/sitemap.xml | head -40',
    manual: [
      {
        title: 'Read the first ten <loc> values',
        body: 'If the first entries are last year’s campaign pages or a slug you renamed, the file is stale. Crawlers weight the file by how reliable it has been, and a sitemap full of 404s is the fastest way to lose that trust.',
      },
      {
        title: 'Check lastmod is honest',
        body: 'A `lastmod` that changes on every deploy, for every URL, teaches crawlers to ignore the field entirely. A missing `lastmod` is better than a fake one.',
      },
      {
        title: 'Count the URLs and the host',
        body: 'One file caps at 50,000 URLs and 50 MB uncompressed. Every `<loc>` must be on the same host that serves the file — a www / non-www mix or a CDN domain will be rejected outright.',
      },
    ],
    flags: [
      'No sitemap at the robots.txt location or the two conventional paths',
      'XML with no <loc> entries (empty placeholder, or wrong namespace)',
      'URLs on another host',
      'More than 50,000 URLs in one file',
      'No lastmod anywhere, or partial coverage',
      'Sampled URLs that no longer return 200',
    ],
    cases: [
      {
        title: 'The sitemap that outlived the redesign',
        body: 'A rebrand moved every URL from `/services/foo` to `/work/foo` with 301s. The sitemap generator was pointed at the old content model, so it kept advertising the redirecting URLs for three months. Google spent its crawl budget following redirects instead of reading pages.',
      },
      {
        title: 'The index with one child',
        body: 'A plugin converted a 40-URL sitemap into an index pointing at a single child file. Legal, but it adds a round trip for no benefit and breaks the “one file, one fetch” assumption some tools make.',
      },
    ],
  },

  redirect: {
    curl: 'curl -sIL https://example.com/old-page | grep -Ei "^(HTTP/|location)"',
    manual: [
      {
        title: 'Count the hops, not the status codes',
        body: 'Each redirect is a round trip before the browser can start rendering, and each one leaks a little of what the original link earned. Two hops is a smell; three is a bug.',
      },
      {
        title: '301 or 302 — pick deliberately',
        body: '302 and 307 tell crawlers to keep the old URL. On a permanent move that means the old URL keeps competing with the new one, and the link equity you paid for stays where you left it.',
      },
      {
        title: 'Follow the chain to the last hop',
        body: 'The expensive failure is a chain that ends on a 404: the redirect is in place, the destination was deleted six months later, and every inbound link now lands on nothing.',
      },
    ],
    flags: [
      'More than two hops before the final page',
      'A chain that ends on a 4xx or 5xx',
      'Temporary status codes on a permanent move',
      'Redirect loop (a URL revisited)',
      'Same-path redirect, usually a trailing-slash or www mismatch',
      'HTTPS downgrade',
      'A host that never answers at all',
    ],
    cases: [
      {
        title: 'The trailing slash that cost a week',
        body: 'A host redirects `/pricing` → `/pricing/`, and the CMS also emits `/pricing/` → `/pricing`. Two templates disagreeing produced a loop that only showed up on mobile Safari. The chain view makes that visible in one screen.',
      },
      {
        title: 'The 302 that stayed for two years',
        body: 'A campaign landing page was redirected “temporarily” to the homepage, then forgotten. Google kept both URLs in the index and split the ranking between them. Changing the status to 301 consolidated it within a few weeks.',
      },
    ],
  },

  hreflang: {
    curl: 'curl -s https://example.com/fr | grep -oE "<link[^>]*hreflang[^>]*>"',
    manual: [
      {
        title: 'Every page must list itself',
        body: 'If the French page omits its own `hreflang="fr"`, the whole cluster is discarded — not just that one entry. This is the single most common hreflang bug and it fails silently.',
      },
      {
        title: 'Return links must match',
        body: 'If `/fr` points at `/de`, `/de` must point back at `/fr`. One-way pairs are dropped. With more than two languages, one missing edge breaks the cluster.',
      },
      {
        title: 'x-default is not optional',
        body: 'x-default is the page served to everyone you did not target: unmatched languages, crawlers, the pricing page linked from a conference talk. Without it, a visitor from a country you never localised lands on whichever variant happens to rank first.',
      },
    ],
    flags: [
      'No self-referencing entry',
      'Missing x-default',
      'Malformed language or region codes (BCP 47)',
      'The same code declared twice',
      'Canonical pointing outside the cluster',
      'A cluster of one (does nothing)',
      '<html lang> absent, which also affects screen readers',
    ],
    cases: [
      {
        title: 'The translated site that never ranked',
        body: 'A nine-language site had correct hreflang on every page except the one that mattered — the homepage. Every cluster that included it was dropped, so the country selectors sent users to pages Google treated as duplicates.',
      },
      {
        title: 'Canonical versus hreflang',
        body: 'Each locale declared the English page as its canonical “to avoid duplicates”. That is the opposite of what hreflang is for: the canonical says “this is a copy”, and Google follows the canonical. The translated pages never indexed.',
      },
    ],
  },

  schema: {
    curl: "curl -s https://example.com | grep -A3 'application/ld+json' | head -40",
    manual: [
      {
        title: 'One broken block kills only itself',
        body: 'JSON-LD that fails to parse is ignored entirely. A trailing comma in the third block means the Organization inside it does not exist, while the first two blocks keep working — so the markup looks half-present in Search Console.',
      },
      {
        title: 'Required fields, not optional ones',
        body: 'A Product without `offers.price` is not “partially eligible” — it is ineligible, and it looks fine in the source. The same applies to an Article with no `datePublished`, and a LocalBusiness with no `address`.',
      },
      {
        title: 'Do not mark up what is not on the page',
        body: 'Structured data must describe visible content: no rating that no one left, no FAQ that is not rendered. That is a manual-action risk, not just a missed rich result.',
      },
    ],
    flags: [
      'A JSON-LD block that does not parse',
      'No @type, so the block describes nothing',
      'Product without offers, or offers without price',
      'Article missing author or datePublished',
      'BreadcrumbList with fewer than two items',
      'LocalBusiness without an address',
      'Retired markup: HowTo, and FAQ rich results for ordinary sites',
    ],
    cases: [
      {
        title: 'The rich result that stopped appearing',
        body: 'A recipe site lost its star ratings overnight. The cause was a template change that started emitting `"ratingValue": "4,8"` with a comma — the value became a string in a locale format, and the node became ineligible.',
      },
      {
        title: 'Two Organizations on one page',
        body: 'A theme and a plugin both emit Organization with different names and logos. Nothing errors, but the brand entity is now ambiguous — and `sameAs` links are split between two nodes instead of one.',
      },
    ],
  },

  og: {
    curl: 'curl -s https://example.com | grep -E "og:(title|description|image|url)"',
    manual: [
      {
        title: 'The image URL must be absolute',
        body: '`og:image` is read by scrapers that have no page context to resolve a relative path against. `/og.png` works in a browser and renders nothing in Slack. This is the single most common cause of a grey link preview.',
      },
      {
        title: 'Size is 1200×630, and the platform crops it',
        body: 'Under 200×200 and most platforms drop the image. Between 200 and 1200 it gets letterboxed. Anything far from 1.91:1 is cropped — usually through the logo.',
      },
      {
        title: 'og:url and canonical should agree',
        body: 'Scrapers credit the URL in `og:url`. If it differs from the canonical, or is missing, shares spread across tracking-parameter variants and count as separate pages.',
      },
    ],
    flags: [
      'No og:image, or a relative path',
      'Image under 200×200, or under the 1200×630 large-card size',
      'Aspect ratio far from 1.91:1',
      'Image that does not load (hotlink protection, redirect to HTML)',
      'Missing og:title, og:description, og:site_name or og:type',
      'twitter:card asking for a large image that does not exist',
      'og:url that disagrees with the page URL',
    ],
    cases: [
      {
        title: 'The launch link that rendered as grey text',
        body: 'A client’s launch post went to a Slack channel of 400 people with no preview. `og:image` was `/static/card.png` — relative. Nobody noticed because it worked when pasted into a browser address bar.',
      },
      {
        title: 'The dynamic OG endpoint behind auth',
        body: '`/api/og?title=…` returned a perfect image for logged-in users and a login redirect for everyone else. Every platform showed the fallback. This check downloads the image, so it fails the same way Slack does.',
      },
    ],
  },
};