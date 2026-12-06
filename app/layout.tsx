import type { Metadata } from 'next';
import './globals.css';
import { Nav } from '@/components/Nav';
import { Footer } from '@/components/Footer';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} — Sturdy Developer Tools, No Bloat`,
    template: `%s · ${site.name}.app`,
  },
  description: site.description,
  applicationName: site.name,
  keywords: [
    'developer tools online',
    'json formatter',
    'webhook tester',
    'svg minifier',
    'regex tester',
    'free developer tools',
  ],
  authors: [{ name: site.author }],
  creator: site.author,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: site.name,
    title: `${site.name} — Sturdy Developer Tools, No Bloat`,
    description: site.description,
    url: site.url,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${site.name} — Sturdy Developer Tools, No Bloat`,
    description: site.description,
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
};

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: site.name,
      url: `${site.url}/`,
    },
    {
      '@type': 'SoftwareApplication',
      name: site.name,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Web',
      url: `${site.url}/`,
      description: site.description,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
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
      </body>
    </html>
  );
}