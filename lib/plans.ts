export type Plan = {
  id: string;
  name: string;
  amount: string;
  period: string;
  note: string;
  cta: string;
  href: string;
  featured?: boolean;
  features: string[];
};

export const plans: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    amount: '$0',
    period: 'forever',
    note: 'No account required',
    cta: 'Check a page',
    href: '/site-audit/',
    features: [
      'Unlimited single-page checks',
      'All 10 checks, with the fix written out',
      'Permanent, shareable result links',
      '30 checks per hour, no signup',
      'JSON formatter and other browser tools',
    ],
  },
  {
    id: 'solo',
    name: 'Solo',
    amount: '$19',
    period: '/ month',
    note: 'or $190 / year — two months free',
    cta: 'Get early access',
    href: 'mailto:support@moosetools.app?subject=Solo%20plan%20—%20early%20access',
    featured: true,
    features: [
      'Everything in Free',
      'Full-site crawls, up to 500 pages',
      '10 sites, weekly re-runs',
      'Diff against the last crawl',
      'Printable reports, no watermark',
      '90-day history',
      'PDF export and your logo: planned',
    ],
  },
  {
    id: 'agency',
    name: 'Agency',
    amount: '$49',
    period: '/ month',
    note: 'or $490 / year',
    cta: 'Ask about Agency',
    href: 'mailto:support@moosetools.app?subject=Agency%20plan',
    features: [
      'Everything in Solo',
      '50 sites, daily re-runs',
      'White-label branding: planned',
      'Reports emailed to the client: planned',
      'CSV export and 24-month history',
      'DPA available on request',
    ],
  },
];