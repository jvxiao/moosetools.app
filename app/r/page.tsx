import type { Metadata } from 'next';
import { SharedReport } from '@/components/SharedReport';
import { pageMeta } from '@/lib/seo';
import { site } from '@/lib/site';
import { decodeSnapshot } from '@/lib/share';

/**
 * 用户自己贴出去的报告页。内容全在 URL 里，服务端不需要知道任何东西。
 * 一律 noindex：这些页面是给具体某个人看的快照，不是内容页，
 * 让爬虫收进去只会制造几千个同质 URL。
 *
 * 但 og 标签不能省：这类链接最常贴进 Slack、微信、邮件里，
 * 没有预览卡的话对方只看到一串 base64。标题和图都从 ?d= 里解出来。
 */
type Props = { searchParams: Promise<{ d?: string | string[] }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const base = pageMeta({
    title: 'Shared check result',
    description: 'A single-page check result shared from MooseTools.',
    path: '/r/',
    noindex: true,
  });

  const params = await searchParams;
  const encoded = typeof params.d === 'string' ? params.d : '';
  const snapshot = encoded ? await decodeSnapshot(encoded) : null;
  if (!snapshot) return base;

  const title = `${snapshot.h} — ${snapshot.s}/100 ${snapshot.g}`;
  const description =
    snapshot.i.length === 0
      ? `Every check passed on ${snapshot.h}. Checked ${snapshot.t} with MooseTools.`
      : `${snapshot.c.h} high, ${snapshot.c.m} medium, ${snapshot.c.l} low on ${snapshot.h}. Checked ${snapshot.t} with MooseTools.`;

  // 图是现画的（app/r/og），内容完全由 ?d= 决定，所以可以跟着链接一起缓存
  const image = `/r/og/?d=${encodeURIComponent(encoded)}`;

  return {
    ...base,
    title,
    description,
    openGraph: {
      ...base.openGraph,
      // og:url 指向这条具体链接：聊天工具按它去重，指到 /r/ 会让二十份报告被当成同一页
      url: `${site.url}/r/?d=${encoded}`,
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default function SharedResultPage() {
  return <SharedReport />;
}