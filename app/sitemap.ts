import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { liveTools } from '@/lib/tools';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${site.url}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${site.url}/tools/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${site.url}/pricing/`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${site.url}/about/`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${site.url}/changelog/`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${site.url}/privacy/`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${site.url}/terms/`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = liveTools.map((tool) => ({
    url: `${site.url}/tools/${tool.slug}/`,
    lastModified: now,
    changeFrequency: 'monthly',
    priority: 0.8,
  }));

  return [...staticRoutes, ...toolRoutes];
}