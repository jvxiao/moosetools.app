import type { Kind } from './core';

/**
 * 检查页里的「顺藤摸瓜」链接：一个检查的结果通常由另一个检查解释。
 * 链接文字写具体（"sitemap checker" 而不是 "here"），这样内链既好读也算数。
 */
export type ReadNext = {
  lead: string;
  links: { href: string; label: string }[];
  /** 一句带内链的收尾，通常指向指南 */
  note?: { before: string; href: string; label: string; after: string };
};

export const KIND_READ_NEXT: Partial<Record<Kind, ReadNext>> = {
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
};
