import type { Kind } from './core';

export type Faq = { question: string; answer: string };

/**
 * 检查页底部的问答。
 *
 * 两条规矩：问题写成真的会被搜出来的句子（"what is a redirect chain"），
 * 答案只写这一页和工具本身能自证的东西——不为了凑字数编场合、不写没有依据的数字。
 *
 * 注意：Google 从 2023 年起基本只给政府和医疗类站点展示 FAQ 富媒体结果，
 * 所以这里的问答价值在于页面本身覆盖长尾问法，而不是指望搜索结果里出现下拉框。
 */
export const KIND_FAQ: Partial<Record<Kind, Faq[]>> = {
  redirect: [
    {
      question: 'What is a redirect chain, and why does it hurt SEO?',
      answer:
        'A redirect chain is two or more redirects between the URL someone requests and the page that finally loads: /old-page sends you to /older-page, which sends you to /new-page. Every hop is a separate request, so it costs a round trip for the visitor and crawl budget for Googlebot, which follows a limited number of hops before it gives up. Each hop is also another place where link signals can be dropped instead of passed on. One hop is normal, two is a warning, three is a rule nobody updated.',
    },
    {
      question: 'When should a redirect be a 301 and when should it be a 302?',
      answer:
        '301 means permanent: a renamed page, an http to https move, a domain change — the old URL is never coming back, so the crawler should replace it. 302 means temporary: a campaign page, an A/B test, a maintenance window — the original URL should stay indexed. The common bug is the opposite of what people expect: a 302 left in place after a permanent move. Nothing breaks on the site, but search engines keep treating the old URL as the real one, and the new URL competes with a page that no longer exists.',
    },
    {
      question: 'How many redirects are too many?',
      answer:
        'One hop per URL. If /a goes to /b and /b goes to /c, edit the rule so /a goes straight to /c — there is no reason for the intermediate step to exist once you know the destination. Chains usually grow one rename at a time: every move adds a hop, nobody removes the previous rule, and a URL that started life with a single redirect ends up three or four deep without anyone deciding that.',
    },
    {
      question: 'Why does my redirect end on a 404, or loop forever?',
      answer:
        'A chain that ends on a 404 almost always points at a URL that was correct when the rule was written and has since been renamed again — the first rule still fires, the second destination is gone. A loop is the same thing in a circle: /a to /b where /b already redirects to /a, or a rule that appends a trailing slash to a URL that then redirects to a version without it. Both are visible in one pass of the check: the status code of the last hop is either 404 or a redirect you have already seen.',
    },
  ],
};
