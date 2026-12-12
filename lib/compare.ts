/**
 * /vs/* 对比页的数据。
 *
 * 写作约束：只写各家公开可见的产品形态（桌面 crawler、单页性能报告、带外链数据的套件），
 * 不写价格数字——价格会变，而且写错一次就是整页不可信。对比的目的不是贬低对方，
 * 是让搜索「X alternative」的人三秒钟判断自己属于哪一边。
 */
export type CompareRow = { dimension: string; ours: string; theirs: string };

export type Compare = {
  slug: string;
  competitor: string;
  /** 页面标题与 H1，带一年的语境但不写年份，避免过期 */
  title: string;
  sub: string;
  /** 对方的强项，先说清楚，别人才信后半段 */
  theirStrength: string;
  /** 我们真正的位置 */
  ourAngle: string;
  rows: CompareRow[];
  pickThem: string[];
  pickUs: string[];
  verdict: string;
};

export const COMPARES: Compare[] = [
  {
    slug: 'screaming-frog',
    competitor: 'Screaming Frog',
    title: 'MooseTools vs Screaming Frog',
    sub: 'A desktop crawler you run on demand, versus a hosted check you open in a browser tab and can hand to a client.',
    theirStrength:
      'Screaming Frog is the serious answer for a deep technical crawl: it follows every link, shows status codes per URL, and gives you a spreadsheet you can filter for hours. If you need to audit 20,000 URLs with custom extraction, nothing here replaces it.',
    ourAngle:
      'Most of what a freelancer actually has to fix lives on ten or twenty pages, and the crawl is not the hard part — knowing which two things to change today is. So this tool answers one page at a time, in the browser, with each issue carrying a why and a fix, and it never asks you to install anything on a client machine.',
    rows: [
      {
        dimension: 'Where it runs',
        ours: 'Hosted. A URL in a form, a result you can link to.',
        theirs: 'Desktop app. Install, keep updated, run locally.',
      },
      {
        dimension: 'What you get back',
        ours: 'Ten checks with severity, why it matters, and the fix.',
        theirs: 'A full crawl table with every URL, header and response.',
      },
      {
        dimension: 'Sharing with a client',
        ours: 'One link that carries the report itself; no login on their side.',
        theirs: 'Export a spreadsheet or PDF and send the file.',
      },
      {
        dimension: 'Scheduled re-runs',
        ours: 'The paid plan crawls on a schedule and diffs against last week.',
        theirs: 'Manual runs, or the cloud version of the same crawler.',
      },
      {
        dimension: 'Learning curve',
        ours: 'None. There are ten rules and each one is explained.',
        theirs: 'Real. Filters, extraction, and config take an afternoon.',
      },
    ],
    pickThem: [
      'You are auditing a site with thousands of URLs.',
      'You need custom extraction, log-file analysis, or JS rendering at depth.',
      'You already have a crawl workflow and a spreadsheet template you trust.',
    ],
    pickUs: [
      'You ship sites for small clients and the whole site is 20 pages.',
      'You want to check one live URL in ten seconds, mid-call with a client.',
      'You want to send a link instead of a 4 MB spreadsheet.',
    ],
    verdict:
      'Keep Screaming Frog for the deep audit you bill for. Use this for the check you do twenty times a week and never wanted to install something for.',
  },
  {
    slug: 'pagespeed',
    competitor: 'PageSpeed Insights',
    title: 'MooseTools vs PageSpeed Insights',
    sub: 'Google tells you how fast a page is. This tells you whether the page can be found and whether it is quietly broken.',
    theirStrength:
      'PageSpeed Insights is the authority on performance: real Chrome field data where Google has it, lab metrics where it does not, and a Core Web Vitals verdict that matches what Search Console reports. If LCP is your problem, start there.',
    ourAngle:
      'Performance is one of ten things that break on a small site, and usually not the first one a client notices. A missing canonical, a description that got cut in the CMS, two H1s from a page builder, an internal link to a 404 — those are invisible until traffic shows up, and PageSpeed will never mention them.',
    rows: [
      {
        dimension: 'Question answered',
        ours: 'Can this page be indexed, described and linked correctly?',
        theirs: 'How fast does this page load, in the field and in the lab?',
      },
      {
        dimension: 'Coverage',
        ours: 'Title, description, headings, canonical, noindex, alt text, internal 404s, redirect chains, mixed content, structured data.',
        theirs: 'Loading, interactivity, layout shift, and a list of optimization opportunities.',
      },
      {
        dimension: 'Output',
        ours: 'Issues ordered by severity, each with the fix sentence you can paste into a ticket.',
        theirs: 'Scores out of 100 per category, plus audits with links to documentation.',
      },
      {
        dimension: 'Repeatability',
        ours: 'Same ten rules every run, so last week and this week are comparable.',
        theirs: 'Field data varies with traffic; lab scores vary with the device profile.',
      },
    ],
    pickThem: [
      'Core Web Vitals is the thing the client is complaining about.',
      'You need the same numbers Google uses for ranking signals.',
    ],
    pickUs: [
      'You want to know why a page is not showing up at all.',
      'You are handing a fix list to a developer who does not need a 100-point score.',
      'You want to check a page you just deployed, before the client sees it.',
    ],
    verdict:
      'They are not substitutes. Run PageSpeed when speed is the question; run this when the question is "is anything obviously wrong before I send this link to the client".',
  },
  {
    slug: 'ahrefs',
    competitor: 'Ahrefs Site Audit',
    title: 'MooseTools vs Ahrefs Site Audit',
    sub: 'A subscription suite built around backlink data, versus a page checker that does one job and stops.',
    theirStrength:
      'Ahrefs earns its price on the parts you cannot build yourself: a backlink index, keyword data, rank tracking, and a site audit that shares the same crawl. If organic growth is the service you sell, the audit tab is a bonus inside a tool you already need.',
    ourAngle:
      'If you build sites rather than run campaigns, you are paying for a backlink index to get a list of missing meta descriptions. This tool is the missing-meta-descriptions part, with no seat count, no project limits on the free tier, and no dashboard to learn.',
    rows: [
      {
        dimension: 'Scope',
        ours: 'Small sites, page by page, plus a scheduled crawl on the paid plan.',
        theirs: 'Whole domains, with backlinks, keywords, competitors and rank history.',
      },
      {
        dimension: 'Cost model',
        ours: 'Free for single pages; a flat monthly price for the crawl.',
        theirs: 'A subscription priced for agencies running campaigns.',
      },
      {
        dimension: 'Setup',
        ours: 'Paste a URL. Nothing to verify, no project to create.',
        theirs: 'Add a project, verify ownership, wait for the first crawl.',
      },
      {
        dimension: 'What it will not do',
        ours: 'No backlinks, no keyword volumes, no rank tracking. On purpose.',
        theirs: 'Nothing missing — it is a different, much larger product.',
      },
    ],
    pickThem: [
      'You sell SEO retainers and need backlink and keyword data.',
      'You need to compare a client against competitors.',
      'Someone else on the team already lives in the dashboard.',
    ],
    pickUs: [
      'You build sites and hand them over; SEO is a checklist, not a service.',
      'You need to check five client sites a week, not run five campaigns.',
      'You want a link you can send that does not require the client to have an account.',
    ],
    verdict:
      'Buy Ahrefs when the deliverable is growth. Use this when the deliverable is a site that is not broken on launch day.',
  },
];

export function compareBySlug(slug: string): Compare | undefined {
  return COMPARES.find((compare) => compare.slug === slug);
}