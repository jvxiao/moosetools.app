import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';
import { KINDS } from '@/lib/inspect/core';
import { liveTools, toolHref } from '@/lib/tools';
import { COMPARES } from '@/lib/compare';
import { GUIDES } from '@/lib/guides';
import lastmod from '@/lib/lastmod.json';

export const dynamic = 'force-static';

/**
 * lastmod 由 `npm run lastmod` 从 git 历史生成到 lib/lastmod.json，不再手写。
 * 不要在这里用 new Date()：每次部署都把所有页面标成「今天改过」，爬虫很快就学会无视 lastmod。
 * 加了新路由记得同时加进 scripts/gen-lastmod.mjs 的 ROUTES，否则回落到 FALLBACK。
 */
const DATES = lastmod as Record<string, string>;
const FALLBACK = '2026-12-06';

const staticRoutes: {
  path: string;
  priority: number;
  changeFrequency: 'weekly' | 'monthly' | 'yearly';
}[] = [
  { path: '/', priority: 1, changeFrequency: 'weekly' },
  { path: '/site-audit/', priority: 0.95, changeFrequency: 'weekly' },
  { path: '/sample/', priority: 0.95, changeFrequency: 'weekly' },
  { path: '/tools/', priority: 0.9, changeFrequency: 'weekly' },
  { path: '/pricing/', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/guides/', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/vs/', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/about/', priority: 0.5, changeFrequency: 'yearly' },
  { path: '/changelog/', priority: 0.5, changeFrequency: 'weekly' },
  { path: '/privacy/', priority: 0.2, changeFrequency: 'yearly' },
  { path: '/terms/', priority: 0.2, changeFrequency: 'yearly' },
];

function dateOf(path: string): Date {
  return new Date(DATES[path] ?? FALLBACK);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const toolRoutes = liveTools
    .map((tool) => toolHref(tool))
    .filter((href) => href.startsWith('/tools/') && href !== '/tools/')
    .map((href) => ({
      url: `${site.url}${href}`,
      lastModified: dateOf(href),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    }));

  // 六个单点检查页是免费层的入口，优先级和 /tools/ 同级而不是卫星工具
  const checkRoutes = KINDS.map((kind) => ({
    url: `${site.url}/check/${kind}/`,
    lastModified: dateOf(`/check/${kind}/`),
    changeFrequency: 'monthly' as const,
    priority: 0.85,
  }));

  return [
    ...staticRoutes.map((route) => ({
      url: `${site.url}${route.path}`,
      lastModified: dateOf(route.path),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...GUIDES.map((guide) => ({
      url: `${site.url}/guides/${guide.slug}/`,
      lastModified: dateOf(`/guides/${guide.slug}/`),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    ...COMPARES.map((compare) => ({
      url: `${site.url}/vs/${compare.slug}/`,
      lastModified: dateOf(`/vs/${compare.slug}/`),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...toolRoutes,
    ...checkRoutes,
  ];
}