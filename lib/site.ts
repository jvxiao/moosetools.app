export const site = {
  name: 'MooseTools',
  domain: 'moosetools.app',
  url: 'https://moosetools.app',
  tagline: 'Find what broke before your client does.',
  description:
    'Free page checks for people who ship sites for clients. Ten checks on any URL, no signup. The paid plan crawls the whole site on a schedule and emails a white-label PDF.',
  email: 'support@moosetools.app',
  author: 'MooseTools',
  price: {
    soloMonthly: 19,
    soloYearly: 190,
    agencyMonthly: 49,
    agencyYearly: 490,
  },
} as const;

export type NavMenuItem = {
  href: string;
  label: string;
  hint: string;
};

export type NavItem = {
  href: string;
  label: string;
  /** 有值时该项在桌面端悬浮展开下拉面板 */
  menu?: NavMenuItem[];
  menuTitle?: string;
};

export const navLinks: NavItem[] = [
  {
    href: '/tools/',
    label: 'Tools',
    menuTitle: 'Checkers',
    menu: [
      {
        href: '/site-audit/',
        label: 'Page Check',
        hint: 'Ten checks on one URL, with the fix written out',
      },
      { href: '/check/robots/', label: 'robots.txt', hint: 'What it blocks, and what shipped by accident' },
      { href: '/check/sitemap/', label: 'Sitemap', hint: 'What it lists, and what still answers 200' },
      { href: '/check/redirect/', label: 'Redirects', hint: 'Every hop, its status code and what it costs' },
      { href: '/check/hreflang/', label: 'hreflang', hint: 'The four mistakes that void the whole block' },
      { href: '/check/schema/', label: 'Structured data', hint: 'Required fields that silently kill rich results' },
      { href: '/check/og/', label: 'Link preview', hint: 'The card as the platform actually renders it' },
    ],
  },
  { href: '/pricing/', label: 'Pricing' },
  { href: '/changelog/', label: 'Changelog' },
];

export const footerLinks = [
  {
    title: 'Checks',
    items: [
      { href: '/check/robots/', label: 'robots.txt' },
      { href: '/check/sitemap/', label: 'Sitemap' },
      { href: '/check/redirect/', label: 'Redirects' },
      { href: '/check/hreflang/', label: 'hreflang' },
      { href: '/check/schema/', label: 'Structured data' },
      { href: '/check/og/', label: 'Link preview' },
    ],
  },
  {
    title: 'Product',
    items: [
      { href: '/site-audit/', label: 'Free page check' },
      { href: '/sample/', label: 'Scan 10 pages' },
      { href: '/tools/', label: 'All checks' },
      { href: '/pricing/', label: 'Pricing' },
      { href: '/changelog/', label: 'Changelog' },
    ],
  },
  {
    title: 'Reading',
    items: [
      { href: '/guides/', label: 'Guides' },
      { href: '/vs/', label: 'Compare' },
    ],
  },
  {
    title: 'Company',
    items: [
      { href: '/about/', label: 'About' },
      { href: `mailto:${site.email}`, label: 'Contact' },
    ],
  },
  {
    title: 'Legal',
    items: [
      { href: '/privacy/', label: 'Privacy policy' },
      { href: '/terms/', label: 'Terms of service' },
    ],
  },
] as const;