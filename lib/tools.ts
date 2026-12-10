export type ToolStatus = 'live' | 'soon';
export type ToolTier = 'core' | 'checker' | 'satellite';

export type Tool = {
  name: string;
  slug: string;
  blurb: string;
  status: ToolStatus;
  tier: ToolTier;
  /** 付费层才有的能力 */
  pro?: boolean;
  /** 默认 /tools/<slug>/，核心产品挂在独立路由下 */
  href?: string;
};

export type ToolGroup = {
  category: string;
  note: string;
  items: Tool[];
};

export const toolGroups: ToolGroup[] = [
  {
    category: 'Site checks',
    note: 'Does the page still do what you told the client it does?',
    items: [
      {
        name: 'Page Check',
        slug: 'page-check',
        blurb:
          'Ten checks on any URL — title, canonical, noindex, broken links, redirect chains — with a score and the fix written out.',
        status: 'live',
        tier: 'core',
        href: '/site-audit/',
      },
      {
        name: 'Full-Site Audit',
        slug: 'full-site-audit',
        blurb:
          'Crawl up to 500 pages, re-run on a schedule, diff against last week, export a white-label PDF.',
        status: 'soon',
        tier: 'core',
        pro: true,
      },
    ],
  },
  {
    category: 'Single-purpose checkers',
    note: 'One URL in, one verdict out. Each one feeds findings into the full audit.',
    items: [
      {
        name: 'robots.txt Checker',
        slug: 'robots',
        blurb: 'Reachable, what it blocks, and whether a staging rule shipped to production.',
        status: 'live',
        tier: 'checker',
        href: '/check/robots/',
      },
      {
        name: 'Sitemap Checker',
        slug: 'sitemap',
        blurb: 'Where the file lives, what it lists, and whether the first URLs still answer 200.',
        status: 'live',
        tier: 'checker',
        href: '/check/sitemap/',
      },
      {
        name: 'Redirect Checker',
        slug: 'redirect',
        blurb: 'Follow the whole chain: every hop, its status code, and what it costs.',
        status: 'live',
        tier: 'checker',
        href: '/check/redirect/',
      },
      {
        name: 'hreflang Checker',
        slug: 'hreflang',
        blurb: 'Missing self-reference, x-default, malformed codes, canonical conflicts.',
        status: 'live',
        tier: 'checker',
        href: '/check/hreflang/',
      },
      {
        name: 'Structured Data Checker',
        slug: 'schema',
        blurb: 'Every JSON-LD block parsed, plus the required fields that silently void it.',
        status: 'live',
        tier: 'checker',
        href: '/check/schema/',
      },
      {
        name: 'Social Card Preview',
        slug: 'og',
        blurb: 'The rendered card, plus the image dimensions that decide whether it shows.',
        status: 'live',
        tier: 'checker',
        href: '/check/og/',
      },
    ],
  },
  {
    category: 'Everyday tools',
    note: 'Browser-only, no account, still here because you use them.',
    items: [
      {
        name: 'JSON Formatter & Validator',
        slug: 'json-formatter',
        blurb: 'Format, minify and validate JSON, with the exact error position spelled out.',
        status: 'live',
        tier: 'satellite',
        href: '/tools/json-formatter/',
      },
    ],
  },
];

export const allTools: Tool[] = toolGroups.flatMap((group) => group.items);

export const liveTools = allTools.filter((tool) => tool.status === 'live');

export function toolHref(tool: Tool): string {
  return tool.href ?? `/tools/${tool.slug}/`;
}