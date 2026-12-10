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
        blurb: 'Is the file reachable, does it block the paths you think it does.',
        status: 'soon',
        tier: 'checker',
      },
      {
        name: 'Sitemap Checker',
        slug: 'sitemap',
        blurb: 'Valid XML, reachable URLs, and what is listed but never linked.',
        status: 'soon',
        tier: 'checker',
      },
      {
        name: 'Redirect Checker',
        slug: 'redirect',
        blurb: 'Follow the whole chain and show every hop with its status code.',
        status: 'soon',
        tier: 'checker',
      },
      {
        name: 'hreflang Checker',
        slug: 'hreflang',
        blurb: 'Reciprocal tags, missing return links, and language codes that do not exist.',
        status: 'soon',
        tier: 'checker',
      },
      {
        name: 'Structured Data Checker',
        slug: 'schema',
        blurb: 'Parse every JSON-LD block and show which one is silently broken.',
        status: 'soon',
        tier: 'checker',
      },
      {
        name: 'Social Card Preview',
        slug: 'og',
        blurb: 'What the link actually looks like when it is pasted into Slack or X.',
        status: 'soon',
        tier: 'checker',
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