import type { Kind } from './core';

/**
 * 六个检查页的标题与描述。写的是人真正会搜的词（"checker", "test", "validator"），
 * 不是内部叫法；页面 H1 默认仍然说人话，两者不必一致。
 *
 * 少数页面的 H1 也用搜索词重写（见 h1）：品牌化的那句留在 og 卡上，
 * 因为社交分享要的是气势，搜索结果要的是匹配。
 */
export type KindSeo = {
  title: string;
  description: string;
  /** 覆盖 KIND_META.h1，只影响页面 H1，不影响 og 标题 */
  h1?: string;
  /** title 里已经写了品牌，别再让全站模板追加 "· MooseTools.app" */
  titleIsFull?: boolean;
};

export const KIND_SEO: Record<Kind, KindSeo> = {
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
    title: 'Free Redirect Checker – Check 301/302 Redirect Chains & Status Codes | MooseTools',
    titleIsFull: true,
    h1: 'Free Redirect Checker: Trace URL Redirect Chains & HTTP Status Codes',
    description:
      'Paste any URL and see every hop in its redirect chain — 301 vs 302, loops, http→https and www switches, and chains that end on a 404 — with the status code and timing of each one. Free, no signup.',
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
