import type { Metadata } from 'next';
import { SharedReport } from '@/components/SharedReport';
import { pageMeta } from '@/lib/seo';

/**
 * 用户自己贴出去的报告页。内容全在 URL 里，服务端不需要知道任何东西。
 * 一律 noindex：这些页面是给具体某个人看的快照，不是内容页，
 * 让爬虫收进去只会制造几千个同质 URL。
 */
export const metadata: Metadata = pageMeta({
  title: 'Shared check result',
  description: 'A single-page check result shared from MooseTools.',
  path: '/r/',
  noindex: true,
});

export default function SharedResultPage() {
  return <SharedReport />;
}