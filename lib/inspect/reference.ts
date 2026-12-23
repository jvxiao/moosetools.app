import type { Kind } from './core';

/**
 * 检查页的「速查表」：一段可以直接抄的样板，加上一张对照表。
 *
 * 这类内容的价值不在长，而在能被人截屏带走——大多数搜 "robots.txt example"
 * 的人要的就是一段能复制的文件，不是解释。
 */
export type Reference = {
  eyebrow: string;
  title: string;
  lead?: string;
  code?: { label: string; body: string };
  rows?: { k: string; v: string }[];
  rowsLabel?: string;
};

export const KIND_REFERENCE: Partial<Record<Kind, Reference>> = {
  robots: {
    eyebrow: 'Copy this',
    title: 'A robots.txt that is correct and boring',
    lead: 'Four lines cover most sites. Everything is allowed unless a Disallow says otherwise, and when two rules both match, the more specific one wins — not the last line in the file.',
    code: {
      label: 'robots.txt',
      body: `User-agent: *
Disallow: /admin/
Disallow: /search?

Sitemap: https://example.com/sitemap.xml`,
    },
    rowsLabel: 'Directive',
    rows: [
      { k: 'User-agent: *', v: 'Applies to every crawler. A block for one bot goes in its own group, above the wildcard group.' },
      { k: 'Disallow: /path/', v: 'Prefix match. /admin/ blocks /admin/users; it does not block /blog/admin-notes.' },
      { k: 'Allow: /path/', v: 'Carves an exception out of a broader Disallow. Longest match wins, not the last line.' },
      { k: 'Sitemap:', v: 'Points crawlers at the file. It is not a directive and does not need a User-agent above it.' },
      { k: 'Noindex:', v: 'Not supported. A noindex line here is ignored — use the meta tag or the header instead.' },
    ],
  },

  sitemap: {
    eyebrow: 'Copy this',
    title: 'The smallest sitemap that works',
    lead: 'One urlset, only canonical URLs that answer 200, and a lastmod you can defend. Index files are for when you outgrow the limits below.',
    code: {
      label: 'sitemap.xml',
      body: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://example.com/pricing/</loc>
    <lastmod>2026-12-01</lastmod>
  </url>
  <url>
    <loc>https://example.com/guides/</loc>
    <lastmod>2026-12-18</lastmod>
  </url>
</urlset>`,
    },
    rowsLabel: 'Limit',
    rows: [
      { k: '50,000 URLs', v: 'Per file. Past that you need a sitemap index pointing at several files.' },
      { k: '50 MB', v: 'Per file, uncompressed. Gzip it and submit the .gz if you get close.' },
      { k: 'Status 200 only', v: 'A sitemap entry that 301s or 404s is a wasted fetch, and a wasted fetch is crawl budget.' },
      { k: 'Canonical only', v: 'List the URL you want indexed. Listing both /p and /p?ref=x splits the signal for no reason.' },
      { k: 'lastmod', v: 'W3C datetime. Leave it out rather than have it change on every deploy — a date that always moves gets ignored.' },
    ],
  },

  hreflang: {
    eyebrow: 'Copy this',
    title: 'A cluster with a self-reference and an x-default',
    lead: 'Every page in the set lists every page in the set, including itself. The x-default is the one served when no language matches.',
    code: {
      label: '<head>',
      body: `<link rel="alternate" hreflang="en" href="https://example.com/" />
<link rel="alternate" hreflang="en-GB" href="https://example.com/uk/" />
<link rel="alternate" hreflang="fr" href="https://example.com/fr/" />
<link rel="alternate" hreflang="zh-Hans" href="https://example.com/zh/" />
<link rel="alternate" hreflang="x-default" href="https://example.com/" />`,
    },
    rowsLabel: 'Code',
    rows: [
      { k: 'en', v: 'Language only. Serves every English speaker who is not matched by a more specific entry.' },
      { k: 'en-GB', v: 'Language plus region. Use it only when the content genuinely differs from plain en.' },
      { k: 'zh-Hans', v: 'Script subtag. Hans and Hant are different pages, not different regions of the same page.' },
      { k: 'x-default', v: 'The fallback. Usually the global English page or a language selector — it is not optional in practice.' },
      { k: 'Self-reference', v: 'The most common bug: fr/ lists en/ and de/ but not fr/, which voids the whole cluster.' },
    ],
  },

  schema: {
    eyebrow: 'Copy this',
    title: 'JSON-LD for the two types that earn something',
    lead: 'Most sites need Article and BreadcrumbList, plus one entity node for the organization. Everything else is optional and only pays off when the required fields are actually filled.',
    code: {
      label: 'JSON-LD',
      body: `<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": "A 302 costs you more than a 301",
  "datePublished": "2026-12-23",
  "author": { "@type": "Person", "name": "Xiao" },
  "publisher": { "@id": "https://example.com/#organization" }
}
</script>`,
    },
    rowsLabel: 'Type',
    rows: [
      { k: 'Article / BlogPosting', v: 'headline, datePublished, author, image. Missing author or date gets the node dropped silently.' },
      { k: 'BreadcrumbList', v: 'The cheapest win on the site: it changes the URL line in the result, nothing else.' },
      { k: 'Organization', v: 'One node, referenced by @id everywhere else. Gives Google the logo and the sameAs links.' },
      { k: 'Product', v: 'Needs offers with price and priceCurrency, or the node is ignored. Reviews must be real, not invented.' },
      { k: 'FAQPage', v: 'Valid, but Google has narrowed FAQ rich results to government and health sites. Do not expect the dropdown.' },
    ],
  },

  og: {
    eyebrow: 'Copy this',
    title: 'The meta block, and what each platform crops to',
    lead: 'Four tags do most of the work. The image must be an absolute URL — a relative path renders as an empty card in every client.',
    code: {
      label: '<head>',
      body: `<meta property="og:title" content="Free robots.txt Checker" />
<meta property="og:description" content="See robots.txt the way a crawler reads it." />
<meta property="og:image" content="https://example.com/og/robots.png" />
<meta property="og:url" content="https://example.com/check/robots/" />
<meta name="twitter:card" content="summary_large_image" />`,
    },
    rowsLabel: 'Platform',
    rows: [
      { k: 'Facebook', v: '1.91:1 at 1200×630. Crops to a square in some placements — keep text inside the middle 80%.' },
      { k: 'LinkedIn', v: '1.91:1 at 1200×627. Tighter crop than Facebook on the sides.' },
      { k: 'X', v: 'summary_large_image is 2:1 at 1200×600. Closer to 1.91:1 still renders, just with bars.' },
      { k: 'Slack', v: 'Roughly 1.91:1. Falls back to the favicon and the page title if og:image is missing or blocked.' },
      { k: 'iMessage', v: 'Same tags, cached harder than anywhere else — a fix can take a day to show up in an existing thread.' },
    ],
  },
};
