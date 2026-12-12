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

export const navLinks = [
  { href: '/site-audit/', label: 'Page check' },
  { href: '/tools/', label: 'Tools' },
  { href: '/pricing/', label: 'Pricing' },
  { href: '/changelog/', label: 'Changelog' },
] as const;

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