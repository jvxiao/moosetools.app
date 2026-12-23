import type { Kind } from './core';

/**
 * 检查页里的「顺藤摸瓜」链接：一个检查的结果通常由另一个检查解释。
 *
 * 两条规矩：链接文字写具体（"sitemap checker" 而不是 "here"），并且每一页挑的
 * 是这页失败时真正会连带出问题的工具——不是把同一份清单抄六遍。
 */
export type ReadNext = {
  lead: string;
  links: { href: string; label: string }[];
  /** 一句带内链的收尾，通常指向指南 */
  note?: { before: string; href: string; label: string; after: string };
};

export const KIND_READ_NEXT: Record<Kind, ReadNext> = {
  robots: {
    lead: 'A blocked path usually shows up somewhere else first. These catch it:',
    links: [
      { href: '/check/sitemap/', label: 'sitemap checker' },
      { href: '/check/redirect/', label: 'redirect checker' },
    ],
    note: {
      before: 'If the block is real and you are about to fix five things at once, read ',
      href: '/guides/order-of-fixes/',
      label: 'the order that stops you wasting the fix',
      after: '.',
    },
  },
  sitemap: {
    lead: 'What the sitemap advertises is only half the story. These check the other half:',
    links: [
      { href: '/check/robots/', label: 'robots.txt checker' },
      { href: '/check/redirect/', label: 'redirect checker' },
    ],
    note: {
      before: 'On lastmod dates specifically, there is a note on ',
      href: '/guides/lastmod-is-a-promise/',
      label: 'why a lastmod you did not mean is worse than none',
      after: '.',
    },
  },
  redirect: {
    lead: 'A chain is usually a symptom. These find the cause:',
    links: [
      { href: '/check/sitemap/', label: 'sitemap checker' },
      { href: '/check/robots/', label: 'robots.txt checker' },
      { href: '/check/hreflang/', label: 'hreflang checker' },
    ],
    note: {
      before: 'If you want the longer argument, there is a note on ',
      href: '/guides/redirect-chains/',
      label: 'why a stray 302 costs you crawl budget',
      after: '.',
    },
  },
  hreflang: {
    lead: 'A broken cluster is rarely only about hreflang:',
    links: [
      { href: '/site-audit/', label: 'full page check' },
      { href: '/check/og/', label: 'link preview checker' },
    ],
    note: {
      before: 'The usual cause is a canonical that disagrees with the cluster — there is a note on ',
      href: '/guides/canonical-tags/',
      label: 'why canonicals go wrong on the pages that matter',
      after: '.',
    },
  },
  schema: {
    lead: 'Markup is only half of a rich result. The other half:',
    links: [
      { href: '/site-audit/', label: 'full page check' },
      { href: '/check/og/', label: 'link preview checker' },
    ],
  },
  og: {
    lead: 'The preview is the last thing that breaks before launch. Earlier links:',
    links: [
      { href: '/check/redirect/', label: 'redirect checker' },
      { href: '/check/schema/', label: 'structured data checker' },
    ],
    note: {
      before: 'A preview that renders nothing is usually a redirect or an absolute-URL bug — ',
      href: '/guides/order-of-fixes/',
      label: 'fix the plumbing before the polish',
      after: '.',
    },
  },
};
