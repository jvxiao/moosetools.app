import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // /r/ 是用户贴出去的报告快照，内容全在 URL 里，收进索引只会制造几千个同质页面
        disallow: ['/api/', '/dashboard/', '/r/'],
      },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}