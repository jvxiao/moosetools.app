import type { Metadata } from 'next';
import { site } from './site';

/** 全站默认分享图，1200×630，由 scripts/build-og.mjs 生成 */
export const DEFAULT_OG = '/og/default.png';

export type PageMetaInput = {
  /** 不含品牌后缀，模板会自动加 “ · MooseTools.app” */
  title: string;
  description: string;
  /** 带首尾斜杠的站内路径，如 '/check/robots/' */
  path: string;
  /** 覆盖默认分享图 */
  image?: string;
  /** 分享卡上的标题，默认等同于 title */
  ogTitle?: string;
  type?: 'website' | 'article';
  noindex?: boolean;
};

/**
 * 每个页面都走这里，避免出现「加了 canonical 忘了 og」这类半套配置。
 * Next 会做浅合并：子页面不写 openGraph 时会继承根布局的，标题却是首页的。
 */
export function pageMeta({
  title,
  description,
  path,
  image = DEFAULT_OG,
  ogTitle,
  type = 'website',
  noindex = false,
}: PageMetaInput): Metadata {
  const url = `${site.url}${path}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type,
      siteName: site.name,
      locale: 'en_US',
      url,
      title: ogTitle ?? title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: ogTitle ?? title }],
    },
    twitter: {
      card: 'summary_large_image',
      title: ogTitle ?? title,
      description,
      images: [image],
    },
  };
}

/** 面包屑：Google 用它替换搜索结果里的 URL 行 */
export function breadcrumb(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${site.url}${item.path}`,
    })),
  };
}

/** 把 JSON-LD 塞进页面，避免每处都写 dangerouslySetInnerHTML */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}