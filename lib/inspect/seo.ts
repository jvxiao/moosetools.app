import type { Kind } from './core';

/**
 * 六个检查页的标题与描述。写的是人真正会搜的词（"checker", "test", "validator"），
 * 不是内部叫法；页面 H1 仍然说人话，两者不必一致。
 */
export const KIND_SEO: Record<Kind, { title: string; description: string }> = {
  robots: {
    title: 'robots.txt checker — test any site, free',
    description:
      'Paste a domain and see the robots.txt the way a crawler reads it: which paths are blocked, whether CSS is blocked, and whether a staging rule shipped to production. No signup.',
  },
  sitemap: {
    title: 'Sitemap checker — validate XML and find dead URLs',
    description:
      'Finds the sitemap from robots.txt or the default paths, parses it, and checks whether the first URLs still answer 200. Flags foreign hosts, missing lastmod and 50,000-URL overflow.',
  },
  redirect: {
    title: 'Redirect checker — every hop, every status code',
    description:
      'Follow a URL through its full redirect chain and see each hop with its status code and timing. Catches loops, 302s on permanent moves, and chains that end on a 404.',
  },
  hreflang: {
    title: 'hreflang checker — catch the four bugs that void it',
    description:
      'Checks a page’s hreflang cluster for missing self-reference, missing x-default, malformed language codes, duplicates, and a canonical that points outside the cluster.',
  },
  schema: {
    title: 'Structured data checker — validate JSON-LD, free',
    description:
      'Parses every JSON-LD block on a page, lists the schema types it finds, and flags the required fields that silently make a node ineligible — plus markup Google has retired.',
  },
  og: {
    title: 'Open Graph checker — link preview and og:image size',
    description:
      'Renders the link preview from the og and twitter tags, downloads og:image to measure its real dimensions, and flags relative paths, small images and og:url mismatches.',
  },
};