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
    cta: 'Start using tools',
    href: '/tools/',
    features: [
      'Every browser-based tool, unlimited use',
      'No ads, no popups, no interstitials',
      'No signup, no email wall',
      'Data stays in your browser',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    amount: '$4.99',
    period: '/ month',
    note: 'or $49 / year — save 18%',
    cta: 'Go Pro',
    href: '/pricing/',
    featured: true,
    features: [
      'Everything in Free',
      'Cloud sync for templates and history',
      'Batch processing, no one-file limit',
      'Uptime monitoring, up to 25 endpoints',
      '30-day webhook log retention',
    ],
  },
  {
    id: 'team',
    name: 'Team',
    amount: '$19.99',
    period: '/ month',
    note: '5 seats included',
    cta: 'Talk to us',
    href: '/pricing/',
    features: [
      'Everything in Pro',
      'Shared templates across the team',
      'Unlimited monitored endpoints',
      'Exportable API test reports',
    ],
  },
];