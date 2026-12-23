import type { Kind } from './core';

/**
 * 六个检查页的标题与描述。写的是人真正会搜的词（"checker", "test", "validator"），
 * 不是内部叫法。
 *
 * 所有页面都用 h1 覆盖成带搜索词的写法，品牌化的那句降级为副标题
 * （见 app/check/[kind]/page.tsx：og 卡标题仍然用它，社交分享要的是气势）。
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
    title: 'Free robots.txt Checker & Validator — Test Any Domain | MooseTools',
    titleIsFull: true,
    h1: 'Free robots.txt Checker & Tester',
    description:
      'Paste a domain and test its robots.txt the way a crawler reads it: which paths are blocked, whether CSS or JS is blocked, and whether a staging rule shipped to production. Free, no signup.',
  },
  sitemap: {
    title: 'Free XML Sitemap Checker & Validator — Find Dead URLs | MooseTools',
    titleIsFull: true,
    h1: 'XML Sitemap Checker & Validator',
    description:
      'Checks a sitemap the way a crawler does: finds the file robots.txt points at, validates the XML, and fetches its first URLs to see which ones already 404. Flags foreign hosts, a broken lastmod and the 50,000-URL limit.',
  },
  redirect: {
    title: 'Free Redirect Checker – Check 301/302 Redirect Chains & Status Codes | MooseTools',
    titleIsFull: true,
    h1: 'Free Redirect Checker: Trace URL Redirect Chains & HTTP Status Codes',
    description:
      'Paste any URL and see every hop in its redirect chain — 301 vs 302, loops, http→https and www switches, and chains that end on a 404 — with the status code and timing of each one. Free, no signup.',
  },
  hreflang: {
    title: 'Free hreflang Tag Checker & Validator — Audit Return Links | MooseTools',
    titleIsFull: true,
    h1: 'Free hreflang Tag Checker',
    description:
      'Checks an hreflang cluster for the four bugs that void it: a missing self-reference, a missing x-default, malformed language codes, and a canonical pointing outside the cluster. Free, no signup.',
  },
  schema: {
    title: 'Free Structured Data & JSON-LD Schema Checker | MooseTools',
    titleIsFull: true,
    h1: 'Structured Data & JSON-LD Schema Validator',
    description:
      'Paste a URL and validate its JSON-LD: every block parsed, every schema type listed, and the required fields that silently make a node ineligible — plus markup Google has already retired. Free, no signup.',
  },
  og: {
    title: 'Free Open Graph & Social Link Preview Checker | MooseTools',
    titleIsFull: true,
    h1: 'Open Graph & Link Preview Checker',
    description:
      'Renders the link preview from your og and twitter tags, downloads og:image to measure its real size, and flags relative URLs, images that are too small and an og:url that disagrees with the page. Free, no signup.',
  },
};
