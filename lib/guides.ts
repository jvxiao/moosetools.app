/**
 * /guides/* 的正文。
 *
 * 和 /check/* 的区别：那些页是「一个检查器的说明书」，回答「它查什么、怎么修」；
 * 这里是「几条检查之间的关系」，回答「先修哪个、为什么」。同一个问题的两种搜索意图，
 * 分开写比塞进一页强——一页什么都讲，最后哪件事都讲不清。
 *
 * 数据放这里而不是 MDX：这个站没有构建期的 Markdown 管线，也不需要为三篇文章引一套。
 */
export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'quote'; text: string };

export type Guide = {
  slug: string;
  title: string;
  description: string;
  /** 写给自己看的更新日期，sitemap 用 git 的，这里只是给读者一个参照 */
  date: string;
  minutes: number;
  /** 相关检查页，文章末尾放成三个出口 */
  related: string[];
  blocks: Block[];
};

export const GUIDES: Guide[] = [
  {
    slug: 'order-of-fixes',
    title: 'The order to fix them in',
    description:
      'Eleven checks, one afternoon, and a client waiting. Which failures actually cost money first — and which ones can wait a week without anyone noticing.',
    date: '2026-12-12',
    minutes: 6,
    related: ['redirect', 'og', 'schema'],
    blocks: [
      {
        type: 'p',
        text: 'A report that lists eleven problems in arbitrary order is not a report, it is a chore list. The reason this tool sorts by severity is not that high sounds scarier — it is that some failures make the page invisible, some make it embarrassing, and some only make it slower. Those three are not worth the same afternoon.',
      },
      { type: 'h2', text: 'First: is the page in the index at all' },
      {
        type: 'p',
        text: 'A noindex tag, a canonical pointing at a different URL, or a 404 on the URL you submitted are all the same class of problem: nothing else you fix will matter, because the page is not competing. This is why they go first, and why they are cheap to check — one response, a few bytes of head.',
      },
      {
        type: 'p',
        text: 'The subtle version of this is a canonical that points at the www host while the page is served from the apex, or the same page served with and without a trailing slash. Both look fine in a browser, both split whatever signals the page has earned across two URLs, and neither shows up in a visual review.',
      },
      { type: 'h2', text: 'Second: what the page says about itself' },
      {
        type: 'p',
        text: 'Title, description and heading structure decide what a person sees in a search result before they decide to click. A missing description does not hurt ranking much; it hurts the click, which is what you are actually paid for. Two H1s from a page builder is the same story: not fatal, visibly sloppy.',
      },
      {
        type: 'p',
        text: 'A useful habit: read the title and description out loud as if they were the only thing a stranger will ever see about this business. If it does not survive that, it is not a technical problem, it is a copy problem — and it is the cheapest one on the list to fix.',
      },
      { type: 'h2', text: 'Third: the links that go nowhere' },
      {
        type: 'p',
        text: 'Internal links to a 404, and redirect chains longer than one hop, are the checks that quietly accumulate. Nobody fixes them during launch; six months later every template still points at the old contact page and each visit costs an extra round trip. They are also the easiest to fix in bulk, which is why they belong after the ones that need a decision.',
      },
      { type: 'h2', text: 'Fourth: the things only machines read' },
      {
        type: 'p',
        text: 'Alt text, structured data and mixed content sit at the end not because they are unimportant but because they are the least urgent: images without alt text are an accessibility failure that also loses image search traffic, and structured data that Google retired (FAQ markup for ordinary sites, for instance) is markup that gets ignored rather than shown. Worth fixing, never worth blocking a launch.',
      },
      {
        type: 'quote',
        text: 'The score is a summary, not a target. A page at 82 with a working canonical and a clear title will outperform a page at 96 with a canonical pointing at the wrong host.',
      },
      { type: 'h2', text: 'What to do with a report you disagree with' },
      {
        type: 'p',
        text: 'Every issue in a report here carries the reason and the fix sentence. If you think a finding is wrong for your site, that is information: it usually means the site does something the check cannot see — a proxy rewriting headers, a CDN serving a different head, a bot-blocking rule aimed at crawlers. Check the raw response before you change the page.',
      },
    ],
  },
  {
    slug: 'canonical-tags',
    title: 'Why canonical tags break on small sites',
    description:
      'Four ways a canonical tag goes wrong on a site that was not built to need one — and how each of them looks perfectly fine in a browser.',
    date: '2026-12-12',
    minutes: 5,
    related: ['redirect', 'sitemap', 'og'],
    blocks: [
      {
        type: 'p',
        text: 'A canonical tag is a promise: this URL is the one that counts. On a small site it is usually generated automatically by a framework, which is good, and then broken by one of four ordinary things, which is not.',
      },
      { type: 'h2', text: '1. It points at the other host' },
      {
        type: 'p',
        text: 'You set up the site on example.com, then add www because the client asked. Now every page says rel=canonical to https://example.com/page while the page is served from https://www.example.com/page. Google follows the canonical, lands on a redirect, and has to decide which of two URLs you meant. Sometimes it guesses right. Guessing is not a strategy.',
      },
      {
        type: 'p',
        text: 'The fix is one line in the framework config, plus one redirect rule so the two hosts never both answer 200. Do both: a canonical and a 301 saying the same thing is how you make the intent unambiguous.',
      },
      { type: 'h2', text: '2. Trailing slash disagreement' },
      {
        type: 'p',
        text: 'Most frameworks have a trailing-slash setting, and most of them default to the opposite of whatever the sitemap generator assumes. The result is a canonical at /about and a link at /about/, one of which redirects. This is the most common finding in this tool\'s canonical check, and the least interesting to fix — which is why it stays for years.',
      },
      { type: 'h2', text: '3. It is relative, or worse, empty' },
      {
        type: 'p',
        text: 'A relative canonical (href="/about") is technically allowed and mostly understood. An empty one (href="") is a trap: some crawlers read it as "this URL is not canonical anywhere" and drop the page. That one usually comes from a template variable that was never filled in — the CMS rendered the tag, but had nothing to put inside it.',
      },
      { type: 'h2', text: '4. Every page claims to be the homepage' },
      {
        type: 'p',
        text: 'This happens when a layout component hardcodes the canonical from the site config instead of the current route. The homepage is fine; the other forty pages each tell Google they are duplicates of it. Nothing in the browser shows this. Nothing in a CMS preview shows this. It takes one request per page to see it, which is exactly the kind of check worth automating.',
      },
      { type: 'h2', text: 'How to verify in ten seconds' },
      {
        type: 'p',
        text: 'Fetch the page, look at the head, compare what the canonical says with what you typed in the address bar. If those two strings are not identical — host, scheme, path, slash — something upstream is rewriting one of them, and that something is the bug.',
      },
    ],
  },
  {
    slug: 'lastmod-is-a-promise',
    title: 'lastmod is a promise, and most sitemaps break it',
    description:
      'If every URL in your sitemap says it changed today, no crawler will believe any of them. Where that date comes from, and how to make it true without maintaining it by hand.',
    date: '2026-12-12',
    minutes: 4,
    related: ['sitemap', 'robots', 'redirect'],
    blocks: [
      {
        type: 'p',
        text: 'The lastmod field in a sitemap has one job: tell a crawler that this URL changed since it last looked. It is a hint, not a guarantee, and crawlers treat it as one — which is exactly why lying about it is expensive. After two or three visits where every date is today, the hint is ignored, and the pages that really did change wait in the same queue as the ones that did not.',
      },
      { type: 'h2', text: 'How the lie happens' },
      {
        type: 'p',
        text: 'Almost always the same way: the sitemap generator wants a date, and the only date the build has is now. So every deploy stamps every URL with deployment time. Add a CI job that rebuilds on a schedule, and the sitemap becomes a clock rather than a record.',
      },
      {
        type: 'p',
        text: 'The other version is hand-maintained dates in a config file. That works until the first busy week, after which half the entries are stale and the other half are wrong in the opposite direction — files changed, dates did not.',
      },
      { type: 'h2', text: 'The honest source is version control' },
      {
        type: 'p',
        text: 'A commit date answers the question directly: when did this URL\'s content last change? Map each route to the files that produce it, ask git for the most recent commit touching any of them, and write that date out. No new tooling, no manual discipline, and the number is wrong only when the mapping is.',
      },
      {
        type: 'p',
        text: 'The mapping is the part worth thinking about. A route is not one file: it is the page, its layout, the shared CSS, and any data file it reads. Include too little and you under-report changes; include too much — globals.css in every route — and every cosmetic tweak marks the whole site as modified, which is the same lie in a nicer voice.',
      },
      { type: 'h2', text: 'What this site does' },
      {
        type: 'p',
        text: 'The sitemap here is generated from git history by a script that runs before a release. Each route declares its own file list. If a route is missing from that list it falls back to a fixed date rather than today, because a wrong-but-stable date is less harmful than a fresh lie every deploy.',
      },
      {
        type: 'quote',
        text: 'A sitemap is not a list of your pages. It is a list of claims about your pages — and the only ones worth making are the ones you can support.',
      },
    ],
  },
  {
    slug: 'redirect-chains',
    title: 'A 302 costs you more than a 301, and nobody notices for a year',
    description:
      'Why a temporary redirect left in place outlives the reason it was written, how chains grow one rename at a time, and the one-line habit that stops both.',
    date: '2026-12-23',
    minutes: 5,
    related: ['redirect', 'sitemap', 'canonical-tags'],
    blocks: [
      {
        type: 'p',
        text: 'Every redirect on a small site was correct when it was written. That is the whole problem: a redirect is a sentence about the past — "this URL used to be that URL" — and nothing in the stack ever goes back to check whether the sentence is still true.',
      },
      { type: 'h2', text: 'The 302 that stays' },
      {
        type: 'p',
        text: 'A 302 is the honest choice while you are unsure: an A/B test, a launch page, a maintenance window. It tells crawlers the move is provisional, so they keep the old URL indexed. Then the test ends, the launch page becomes the real page, and the 302 stays because it works. Nothing errors. The site loads. And the old URL keeps being treated as the canonical one for as long as the status code says the move is temporary.',
      },
      {
        type: 'p',
        text: 'The fix is one character of intent: decide whether the old URL is coming back. If it is not, it is a 301, and the crawl signals consolidate onto the destination instead of pausing in front of it.',
      },
      { type: 'h2', text: 'Chains grow one rename at a time' },
      {
        type: 'p',
        text: 'Nobody writes a three-hop chain. It appears: /pricing-2024 redirects to /pricing, then /pricing is renamed to /plans and gets its own redirect, and the first rule now goes through the second. Each hop is an extra round trip, and each hop is a place where whatever the link had earned can stop travelling.',
      },
      {
        type: 'p',
        text: 'The habit that prevents it: when a URL changes, update the existing rules that already point at it, not just the one you are adding. One rule per old URL, pointing at the final destination. If you can reach a page in two hops, the intermediate rule is the bug.',
      },
      { type: 'h2', text: 'What to run, and when' },
      {
        type: 'p',
        text: 'Run the redirect check on the URLs you know changed — and on the ones you inherited. The output you are looking for is boring: one hop, 301, final status 200. Anything else is a rule written for a site that no longer exists.',
      },
      {
        type: 'quote',
        text: 'A redirect is a promise that the old address still knows where the new one lives. Chains are promises nobody kept.',
      },
    ],
  },
];

export function guideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}