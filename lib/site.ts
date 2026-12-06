export const site = {
  name: 'MooseTools',
  domain: 'moosetools.app',
  url: 'https://moosetools.app',
  tagline: 'Sturdy developer tools. No bloat. No ads.',
  description:
    'Free developer tools for JSON, webhooks, SVG and regex. No ads, no signup, no bloat. Built for people who ship.',
  email: 'support@moosetools.app',
  author: 'MooseTools',
  price: {
    proMonthly: 4.99,
    proYearly: 49,
    teamMonthly: 19.99,
  },
} as const;

export const navLinks = [
  { href: '/tools/', label: 'Tools' },
  { href: '/pricing/', label: 'Pricing' },
  { href: '/changelog/', label: 'Changelog' },
  { href: '/about/', label: 'About' },
] as const;

export const footerLinks = [
  {
    title: 'Product',
    items: [
      { href: '/tools/', label: 'All tools' },
      { href: '/pricing/', label: 'Pricing' },
      { href: '/changelog/', label: 'Changelog' },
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