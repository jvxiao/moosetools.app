import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { KINDS } from '@/lib/inspect/core';
import { liveTools, toolHref } from '@/lib/tools';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${site.url}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${site.url}/site-audit/`, lastModified: now, changeFrequency: 'weekly', priority: 0.95 },
    { url: `${site.url}/tools/`, lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${site.url}/pricing/`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${site.url}/about/`, lastModified: now, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${site.url}/changelog/`, lastModified: now, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${site.url}/privacy/`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${site.url}/terms/`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
  ];

  const toolRoutes: MetadataRoute.Sitemap = liveTools
    .map((tool) => toolHref(tool))
    .filter((href) => href.startsWith('/tools/'))
    .map((href) => ({
      url: `${site.url}${href}`,
      lastModified: now,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    }));

  // 六个单点检查页是免费层的入口，优先级和 /tools/ 同级而不是卫星工具
  const checkRoutes: MetadataRoute.Sitemap = KINDS.map((kind) => ({
    url: `${site.url}/check/${kind}/`,
    lastModified: now,
    changeFrequency: 'monthly' as const,
    priority: 0.85,
  }));

  return [...staticRoutes, ...toolRoutes, ...checkRoutes];
}