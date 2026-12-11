import type { Metadata } from 'next';
import './globals.css';
import { Nav } from '@/components/Nav';
import { Footer } from '@/components/Footer';
import { Analytics } from '@/components/Analytics';
import { site } from '@/lib/site';
import { DEFAULT_OG } from '@/lib/seo';

/** 只在真的配了环境变量时才输出验证标签，避免空标签 */
const verification: Metadata['verification'] = {};
if (process.env.GOOGLE_SITE_VERIFICATION) {
  verification.google = process.env.GOOGLE_SITE_VERIFICATION;
}
if (process.env.BING_SITE_VERIFICATION) {
  verification.other = { 'msvalidate.01': process.env.BING_SITE_VERIFICATION };
}

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Find what broke before your client does`,
    template: `%s · ${site.name}.app`,
  },
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.author, url: `${site.url}/about/` }],
  creator: site.author,
  publisher: site.name,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: site.name,
    locale: 'en_US',
    title: `${site.name} — Find what broke before your client does`,
    description: site.description,
    url: site.url,
    images: [{ url: DEFAULT_OG, width: 1200, height: 630, alt: site.name }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${site.name} — Find what broke before your client does`,
    description: site.description,
    images: [DEFAULT_OG],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  verification,
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
  formatDetection: { telephone: false, email: false, address: false },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${site.url}/#organization`,
      name: site.name,
      url: `${site.url}/`,
      logo: {
        '@type': 'ImageObject',
        url: `${site.url}/logo-512.png`,
        width: 512,
        height: 512,
      },
      description: site.description,
      email: site.email,
    },
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#website`,
      name: site.name,
      url: `${site.url}/`,
      inLanguage: 'en',
      publisher: { '@id': `${site.url}/#organization` },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${site.url}/#app`,
      name: site.name,
      applicationCategory: 'BusinessApplication',
      applicationSubCategory: 'Website audit',
      operatingSystem: 'Web',
      url: `${site.url}/site-audit/`,
      description: site.description,
      publisher: { '@id': `${site.url}/#organization` },
      offers: [
        {
          '@type': 'Offer',
          name: 'Free',
          price: '0',
          priceCurrency: 'USD',
          description: 'Unlimited checks on a single page.',
        },
        {
          '@type': 'Offer',
          name: 'Solo',
          price: '19',
          priceCurrency: 'USD',
          description: '10 sites, 500 pages per crawl, weekly re-runs, white-label PDF.',
        },
        {
          '@type': 'Offer',
          name: 'Agency',
          price: '49',
          priceCurrency: 'USD',
          description: '50 sites, daily re-runs, reports emailed to the client, CSV export.',
        },
      ],
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Nav />
        <main>{children}</main>
        <Footer />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <Analytics />
      </body>
    </html>
  );
}