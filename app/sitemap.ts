import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { KINDS } from '@/lib/inspect/core';
import { liveTools, toolHref } from '@/lib/tools';

export const dynamic = 'force-static';

/**
 * 每个 URL 的真实最后修改日期。不要用 new Date()：每次部署都把所有页面标成「今天改过」，
 * 爬虫很快就学会无视 lastmod。改了内容就来这里改日期。
 */
const REVISED: Record<string, string> = {
  '/': '2026-12-10',
  '/site-audit/': '2026-12-12',
  '/tools/': '2026-12-10',
  '/pricing/': '2026-12-12',
  '/changelog/': '2026-12-12',
  '/about/': '2026-12-06',
  '/privacy/': '2026-12-06',
  '/terms/': '2026-12-06',
  '/tools/json-formatter/': '2026-12-06',
};

const CHECK_REVISED = '2026-12-10';

const staticRoutes: { path: string; priority: number; changeFrequency: 'weekly' | 'monthly' | 'yearly' }[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/site-audit/', priority: 0.95, changeFrequency: 'weekly' },
  { path: '/tools/', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/pricing/', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/about/', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/changelog/', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/privacy/', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms/', priority: 0.2, changeFrequency: 'yearly' },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const toolRoutes = liveTools
    .map((tool) => toolHref(tool))
    .filter((href) => href.startsWith('/tools/'))
    .map((href) => ({
      url: `${site.url}${href}`,
      lastModified: new Date(REVISED[href] ?? CHECK_REVISED),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    }));

  // 六个单点检查页是免费层的入口，优先级和 /tools/ 同级而不是卫星工具
  const checkRoutes = KINDS.map((kind) => ({
    url: `${site.url}/check/${kind}/`,
    lastModified: new Date(CHECK_REVISED),
    changeFrequency: 'monthly' as const,
    priority: 0.85,
  }));

  return [
    ...staticRoutes.map((route) => ({
      url: `${site.url}${route.path}`,
      lastModified: new Date(REVISED[route.path] ?? CHECK_REVISED),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...toolRoutes,
    ...checkRoutes,
  ];
}