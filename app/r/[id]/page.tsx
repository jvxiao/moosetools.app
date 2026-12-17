import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { SharedReport } from '@/components/SharedReport';
import { pageMeta } from '@/lib/seo';
import { site } from '@/lib/site';
import { getShare, isValidShareId } from '@/lib/shares';

/**
 * 短链报告页 /r/<id>。快照存在 moose_shares，服务端取出来直接渲染，
 * 客户端不再需要解码一长串 base64。
 *
 * 与 /r/?d= 一样一律 noindex：这是给具体某个人看的快照，不是内容页。
 * 旧的长链页面继续保留，已发出去的链接不会失效。
 */
type Props = { params: Promise<{ id: string }> };

const loadShare = cache(async (id: string) => {
  if (!isValidShareId(id)) return null;
  return getShare(id);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const base = pageMeta({
    title: 'Shared check result',
    description: 'A single-page check result shared from MooseTools.',
    path: `/r/${id}`,
    noindex: true,
  });

  const snapshot = await loadShare(id);
  if (!snapshot) return base;

  const title = `${snapshot.h} — ${snapshot.s}/100 ${snapshot.g}`;
  const description =
    snapshot.i.length === 0
      ? `Every check passed on ${snapshot.h}. Checked ${snapshot.t} with MooseTools.`
      : `${snapshot.c.h} high, ${snapshot.c.m} medium, ${snapshot.c.l} low on ${snapshot.h}. Checked ${snapshot.t} with MooseTools.`;

  // OG 图同样按 id 从库里取，不把长 payload 塞进图片 URL
  const image = `/r/og/?id=${encodeURIComponent(id)}`;

  return {
    ...base,
    title,
    description,
    openGraph: {
      ...base.openGraph,
      url: `${site.url}/r/${id}`,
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

export default async function SharedShortLinkPage({ params }: Props) {
  const { id } = await params;
  const snapshot = await loadShare(id);
  if (!snapshot) notFound();

  return <SharedReport snapshot={snapshot} stored />;
}
