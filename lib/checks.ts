/**
 * 六个专项检查在导航和列表里的展示文案。
 *
 * 单独放一份，是因为结果页和分享页都是客户端组件：从 lib/inspect/index.ts 里拿 KIND_META
 * 会把六个抓取器一起塞进浏览器包。这里只留字符串，改 KIND_META 的 nav/name/anchor 时同步一下。
 */
export type CheckLink = {
  kind: string;
  nav: string;
  name: string;
  /** 链接文字：带 checker 这个词，比 "auditor" 更接近人搜的说法 */
  anchor: string;
  blurb: string;
};

export const CHECK_LINKS: CheckLink[] = [
  {
    kind: 'robots',
    nav: 'robots.txt',
    name: 'Robots.txt auditor',
    anchor: 'robots.txt checker',
    blurb: 'Which paths a crawler is actually blocked from.',
  },
  {
    kind: 'sitemap',
    nav: 'Sitemap',
    name: 'Sitemap auditor',
    anchor: 'sitemap checker',
    blurb: 'Whether the URLs it advertises still answer 200.',
  },
  {
    kind: 'redirect',
    nav: 'Redirects',
    name: 'Redirect chain auditor',
    anchor: 'redirect checker',
    blurb: 'Every hop between the URL and the page, and what each one costs.',
  },
  {
    kind: 'hreflang',
    nav: 'hreflang',
    name: 'hreflang auditor',
    anchor: 'hreflang checker',
    blurb: 'The four bugs that void an entire language cluster.',
  },
  {
    kind: 'schema',
    nav: 'Schema',
    name: 'Structured data auditor',
    anchor: 'structured data checker',
    blurb: 'Markup that gets ignored instead of shown as a rich result.',
  },
  {
    kind: 'og',
    nav: 'Link preview',
    name: 'Link preview auditor',
    anchor: 'link preview checker',
    blurb: 'The card your client sees before they see the site.',
  },
];
