const { parseHtml } = require('../.tmp-audit/html.js');
const { runRules } = require('../.tmp-audit/rules.js');
const { scoreIssues } = require('../.tmp-audit/score.js');

const { parseRobots, analyseRobots } = require('../.tmp-audit/inspect/robots.js');
const { parseSitemap, analyseSitemap } = require('../.tmp-audit/inspect/sitemap.js');
const { analyseChain } = require('../.tmp-audit/inspect/redirect.js');
const { analyseHreflang } = require('../.tmp-audit/inspect/hreflang.js');
const { analyseJsonLd } = require('../.tmp-audit/inspect/schema.js');
const { analyseOg, extractOg, imageSize } = require('../.tmp-audit/inspect/og.js');

const { encodeSnapshot, decodeSnapshot, snapshotFromResult } = require('../.tmp-audit/share.js');

const {
  bucketByDay,
  summarizePlans,
  summarizeHosts,
  averageScore,
  isAdminAccount,
} = require('../.tmp-audit/admin-stats.js');

let pass = 0;
let fail = 0;

function check(name, fn) {
  try {
    fn();
    pass += 1;
    console.log(`  ok   ${name}`);
  } catch (error) {
    fail += 1;
    console.log(`  FAIL ${name}\n       ${error.message}`);
  }
}

async function checkAsync(name, fn) {
  try {
    await fn();
    pass += 1;
    console.log(`  ok   ${name}`);
  } catch (error) {
    fail += 1;
    console.log(`  FAIL ${name}\n       ${error.message}`);
  }
}

function eq(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function ok(value, label) {
  if (!value) throw new Error(`${label}: expected truthy, got ${JSON.stringify(value)}`);
}

const baseFacts = () => ({
  title: 'Site audit for freelancers — MooseTools',
  metaDescription:
    'A meta description that is long enough to pass the seventy character minimum and not exceed the maximum length allowed by search results.',
  h1: ['Check a page'],
  canonical: 'https://example.com/page',
  robots: null,
  lang: 'en',
  images: ['/a.png'],
  imagesWithoutAlt: 0,
  links: [],
  jsonLd: [],
  hreflang: [],
  insecureResources: [],
  wordCount: 400,
  bytes: 12000,
});

const baseCtx = () => ({
  requestedUrl: 'https://example.com/page',
  finalUrl: 'https://example.com/page',
  status: 200,
  redirects: ['https://example.com/page'],
  deadLinks: [],
  linksChecked: 0,
});

const ids = (issues) => issues.map((i) => i.id);

console.log('parseHtml');

const fixture = `<!doctype html>
<html lang="en">
<head>
  <title>A real page title for testing</title>
  <meta name="description" content="A description long enough to avoid the length rule firing on this fixture page.">
  <meta name="robots" content="index,follow">
  <link rel="canonical" href="https://example.com/page">
  <link rel="alternate" hreflang="de" href="https://example.com/de">
  <script type="application/ld+json">{"@type":"WebSite"}</script>
  <script type="application/ld+json">{"@type":}</script>
</head>
<body>
  <h1>Main heading</h1>
  <h1>Second heading</h1>
  <img src="/no-alt.png">
  <img src="/empty-alt.png" alt="">
  <img src="/has-alt.png" alt="described">
  <img src="http://insecure.example.com/x.png" alt="legacy">
  <a href="/internal">internal</a>
  <a href="/internal">internal again</a>
  <a href="https://other.com/x">external</a>
  <a href="mailto:hi@example.com">mail</a>
  <a href="#top">anchor</a>
  <script>var x = "<h1>not a heading</h1>";</script>
</body>
</html>`;

check('title', () => eq(parseHtml(fixture, 'https://example.com/page', 100).title, 'A real page title for testing', 'title'));
check('two h1 collected', () => eq(parseHtml(fixture, 'https://example.com/page', 100).h1.length, 2, 'h1 count'));
check('h1 inside script ignored', () =>
  ok(!parseHtml(fixture, 'https://example.com/page', 100).h1.includes('not a heading'), 'script h1'));
check('canonical', () =>
  eq(parseHtml(fixture, 'https://example.com/page', 100).canonical, 'https://example.com/page', 'canonical'));
check('images without alt counted', () =>
  eq(parseHtml(fixture, 'https://example.com/page', 100).imagesWithoutAlt, 1, 'alt count'));
check('duplicate links collapse', () =>
  eq(parseHtml(fixture, 'https://example.com/page', 100).links.length, 2, 'link count'));
check('one invalid json-ld', () => {
  const blocks = parseHtml(fixture, 'https://example.com/page', 100).jsonLd;
  eq(blocks.length, 2, 'json-ld count');
  eq(blocks.filter((b) => !b.ok).length, 1, 'invalid count');
});
check('insecure resource detected', () =>
  ok(
    parseHtml(fixture, 'https://example.com/page', 100).insecureResources.includes(
      'http://insecure.example.com/x.png'
    ),
    'mixed content'
  ));
check('hreflang collected', () =>
  eq(parseHtml(fixture, 'https://example.com/page', 100).hreflang.length, 1, 'hreflang count'));

console.log('runRules');

check('clean page produces no issues', () => eq(ids(runRules(baseFacts(), baseCtx())).length, 0, 'issue count'));
check('missing title', () => ok(ids(runRules({ ...baseFacts(), title: null }, baseCtx())).includes('title'), 'title'));
check('missing description', () =>
  ok(ids(runRules({ ...baseFacts(), metaDescription: null }, baseCtx())).includes('meta-description'), 'desc'));
check('two h1', () =>
  ok(ids(runRules({ ...baseFacts(), h1: ['a', 'b'] }, baseCtx())).includes('heading-structure'), 'heading'));
check('no h1', () => ok(ids(runRules({ ...baseFacts(), h1: [] }, baseCtx())).includes('heading-structure'), 'h1'));
check('missing canonical', () =>
  ok(ids(runRules({ ...baseFacts(), canonical: null }, baseCtx())).includes('canonical'), 'canonical'));
check('canonical to other host', () =>
  ok(
    ids(runRules({ ...baseFacts(), canonical: 'https://other.com/x' }, baseCtx())).includes('canonical'),
    'canonical external'
  ));
check('noindex', () =>
  ok(ids(runRules({ ...baseFacts(), robots: 'noindex,follow' }, baseCtx())).includes('noindex'), 'noindex'));
check('images without alt', () =>
  ok(ids(runRules({ ...baseFacts(), imagesWithoutAlt: 3 }, baseCtx())).includes('image-alt'), 'alt'));
check('dead links', () =>
  ok(
    ids(
      runRules(baseFacts(), {
        ...baseCtx(),
        deadLinks: [{ url: 'https://example.com/gone', status: 404 }],
        linksChecked: 4,
      })
    ).includes('internal-404'),
    'dead links'
  ));
check('redirect chain', () =>
  ok(
    ids(
      runRules(baseFacts(), {
        ...baseCtx(),
        redirects: [
          'http://example.com/page',
          'https://www.example.com/page',
          'https://example.com/page',
        ],
      })
    ).includes('redirect-chain'),
    'chain'
  ));
check('single hop is not a chain', () =>
  ok(
    !ids(
      runRules(baseFacts(), {
        ...baseCtx(),
        requestedUrl: 'http://example.com/page',
        redirects: ['http://example.com/page'],
      })
    ).includes('redirect-chain'),
    'single hop'
  ));
check('mixed content', () =>
  ok(
    ids(runRules({ ...baseFacts(), insecureResources: ['http://x.com/a.js'] }, baseCtx())).includes(
      'mixed-content'
    ),
    'mixed content'
  ));
check('broken json-ld', () =>
  ok(
    ids(
      runRules({ ...baseFacts(), jsonLd: [{ raw: '{', ok: false, error: 'Unexpected end' }] }, baseCtx())
    ).includes('structured-data'),
    'json-ld'
  ));
check('404 short circuits to one issue', () => {
  const issues = runRules(baseFacts(), { ...baseCtx(), status: 404 });
  eq(issues.length, 1, 'count');
  eq(issues[0].id, 'page-status', 'id');
});
check('every issue carries why and fix', () => {
  const issues = runRules(
    { ...baseFacts(), title: null, h1: [], canonical: null, imagesWithoutAlt: 2 },
    baseCtx()
  );
  for (const issue of issues) {
    ok(issue.why && issue.why.length > 20, `${issue.id} why`);
    ok(issue.fix && issue.fix.length > 10, `${issue.id} fix`);
  }
});

console.log('score');

check('clean scores 100', () => {
  const result = scoreIssues([]);
  eq(result.score, 100, 'score');
  eq(result.grade, 'Good', 'grade');
});
check('three high issues score 80', () => {
  const issues = ['a', 'b', 'c'].map((id) => ({
    id,
    label: id,
    severity: 'high',
    detail: '',
    why: '',
    fix: '',
  }));
  const result = scoreIssues(issues);
  eq(result.score, 80, 'score');
  eq(result.grade, 'Needs work', 'grade');
});
check('same rule capped at three hits', () => {
  const many = Array.from({ length: 6 }, () => ({
    id: 'image-alt',
    label: 'Image alt',
    severity: 'low',
    detail: '',
    why: '',
    fix: '',
  }));
  const result = scoreIssues(many);
  eq(result.score, 93, 'score');
  eq(result.counts.low, 6, 'raw count still reported');
});

// ── robots.txt ──────────────────────────────────────────────────────────

check('robots: two user-agent blocks make two groups', () => {
  const parsed = parseRobots(
    ['User-agent: *', 'Disallow: /admin', '', 'User-agent: GPTBot', 'Disallow: /'].join('\n')
  );
  eq(parsed.groups.length, 2, 'groups');
  eq(parsed.groups[0].agents[0], '*', 'first agent');
  eq(parsed.groups[1].rules.length, 1, 'second group rules');
});

check('robots: consecutive user-agent lines share one group', () => {
  const parsed = parseRobots(
    ['User-agent: a', 'User-agent: b', 'Disallow: /x'].join('\n')
  );
  eq(parsed.groups.length, 1, 'groups');
  eq(parsed.groups[0].agents.join(','), 'a,b', 'agents');
  eq(parsed.groups[0].rules.length, 1, 'rules');
});

check('robots: comments stripped, sitemap collected', () => {
  const parsed = parseRobots(
    ['# hello', 'User-agent: * # inline', 'Disallow: /tmp # why', 'Sitemap: https://x.test/s.xml'].join(
      '\n'
    )
  );
  eq(parsed.sitemaps.length, 1, 'sitemaps');
  eq(parsed.groups[0].rules[0].path, '/tmp', 'rule path');
});

check('robots: empty Disallow is not a rule', () => {
  const parsed = parseRobots(['User-agent: *', 'Disallow:'].join('\n'));
  eq(parsed.groups[0].rules.length, 0, 'rules');
});

check('robots: blanket disallow is a fail', () => {
  const findings = analyseRobots(
    parseRobots(['User-agent: *', 'Disallow: /', 'Sitemap: https://x.test/s.xml'].join('\n'))
  );
  ok(findings.some((f) => f.level === 'fail'), 'expected a fail');
});

check('robots: blocked css is a warn', () => {
  const findings = analyseRobots(
    parseRobots(['User-agent: *', 'Disallow: /*.css', 'Sitemap: https://x.test/s.xml'].join('\n'))
  );
  const hit = findings.find((f) => f.label.includes('render-blocking'));
  ok(hit, 'expected render-blocking finding');
  eq(hit.level, 'warn', 'level');
});

check('robots: missing sitemap warns', () => {
  const findings = analyseRobots(parseRobots(['User-agent: *', 'Disallow: /admin'].join('\n')));
  ok(
    findings.some((f) => f.label.includes('Sitemap')),
    'expected sitemap warning'
  );
});

// ── sitemap ─────────────────────────────────────────────────────────────

check('sitemap: urlset parses loc and lastmod', () => {
  const parsed = parseSitemap(
    `<urlset><url><loc>https://x.test/a</loc><lastmod>2026-01-02</lastmod></url>` +
      `<url><loc>https://x.test/b</loc></url></urlset>`
  );
  eq(parsed.isIndex, false, 'isIndex');
  eq(parsed.urls.length, 2, 'urls');
  eq(parsed.urls[0].lastmod, '2026-01-02', 'lastmod');
  eq(parsed.urls[1].lastmod, null, 'missing lastmod');
});

check('sitemap: index exposes children', () => {
  const parsed = parseSitemap(
    `<sitemapindex><sitemap><loc>https://x.test/1.xml</loc></sitemap></sitemapindex>`
  );
  eq(parsed.isIndex, true, 'isIndex');
  eq(parsed.children.length, 1, 'children');
});

check('sitemap: foreign host is a fail', () => {
  const parsed = parseSitemap(`<urlset><url><loc>https://other.test/a</loc></url></urlset>`);
  const findings = analyseSitemap(parsed, 'x.test');
  ok(findings.some((f) => f.level === 'fail'), 'expected fail');
});

check('sitemap: no lastmod warns', () => {
  const parsed = parseSitemap(`<urlset><url><loc>https://x.test/a</loc></url></urlset>`);
  const findings = analyseSitemap(parsed, 'x.test');
  ok(findings.some((f) => f.label.includes('lastmod')), 'expected lastmod warn');
});

check('sitemap: clean urlset produces no findings', () => {
  const parsed = parseSitemap(
    `<urlset><url><loc>https://x.test/a</loc><lastmod>2026-01-01</lastmod></url></urlset>`
  );
  eq(analyseSitemap(parsed, 'x.test').length, 0, 'findings');
});

// ── redirect ────────────────────────────────────────────────────────────

check('redirect: single http→https hop is clean', () => {
  const findings = analyseChain(
    [
      { url: 'http://x.test/', status: 301, location: 'https://x.test/', ms: 12 },
      { url: 'https://x.test/', status: 200, location: null, ms: 40 },
    ],
    'http://x.test/'
  );
  ok(!findings.some((f) => f.level === 'fail'), 'no fail');
  ok(findings.some((f) => f.label.includes('HTTPS')), 'https upgrade noted');
  ok(!findings.some((f) => f.label.includes('hops')), 'one hop is not a chain');
});

check('redirect: three hops warn', () => {
  const findings = analyseChain(
    [
      { url: 'https://x.test/a', status: 301, location: 'https://x.test/b', ms: 1 },
      { url: 'https://x.test/b', status: 301, location: 'https://x.test/c', ms: 1 },
      { url: 'https://x.test/c', status: 301, location: 'https://x.test/d', ms: 1 },
      { url: 'https://x.test/d', status: 200, location: null, ms: 1 },
    ],
    'https://x.test/a'
  );
  ok(findings.some((f) => f.label.includes('hops')), 'expected hop warn');
});

check('redirect: 404 at the end is a fail', () => {
  const findings = analyseChain(
    [
      { url: 'https://x.test/a', status: 301, location: 'https://x.test/b', ms: 1 },
      { url: 'https://x.test/b', status: 404, location: null, ms: 1 },
    ],
    'https://x.test/a'
  );
  ok(findings.some((f) => f.level === 'fail' && f.label.includes('404')), 'expected 404 fail');
});

check('redirect: 302 on a permanent move warns', () => {
  const findings = analyseChain(
    [
      { url: 'https://x.test/a', status: 302, location: 'https://x.test/b', ms: 1 },
      { url: 'https://x.test/b', status: 200, location: null, ms: 1 },
    ],
    'https://x.test/a'
  );
  ok(findings.some((f) => f.label.includes('Temporary')), 'expected 302 warn');
});

// ── hreflang ────────────────────────────────────────────────────────────

check('hreflang: no tags is not a problem', () => {
  const findings = analyseHreflang([], 'https://x.test/', null);
  eq(findings.length, 1, 'one note');
  eq(findings[0].level, 'good', 'level');
});

check('hreflang: missing self-reference is a fail', () => {
  const findings = analyseHreflang(
    [
      { lang: 'en', href: 'https://x.test/en' },
      { lang: 'fr', href: 'https://x.test/fr' },
      { lang: 'x-default', href: 'https://x.test/' },
    ],
    'https://x.test/de',
    null
  );
  ok(
    findings.some((f) => f.level === 'fail' && f.label.includes('self-referencing')),
    'expected self-reference fail'
  );
});

check('hreflang: a correct cluster has no fail', () => {
  const findings = analyseHreflang(
    [
      { lang: 'en', href: 'https://x.test/en' },
      { lang: 'fr', href: 'https://x.test/fr' },
      { lang: 'x-default', href: 'https://x.test/en' },
    ],
    'https://x.test/en',
    'https://x.test/en'
  );
  ok(!findings.some((f) => f.level === 'fail'), 'no fail');
});

check('hreflang: malformed code is a fail', () => {
  const findings = analyseHreflang(
    [
      { lang: 'english', href: 'https://x.test/en' },
      { lang: 'fr', href: 'https://x.test/fr' },
      { lang: 'x-default', href: 'https://x.test/en' },
    ],
    'https://x.test/en',
    null
  );
  ok(findings.some((f) => f.level === 'fail' && f.label.includes('malformed')), 'expected fail');
});

check('hreflang: canonical outside the cluster is a fail', () => {
  const findings = analyseHreflang(
    [
      { lang: 'en', href: 'https://x.test/en' },
      { lang: 'fr', href: 'https://x.test/fr' },
      { lang: 'x-default', href: 'https://x.test/en' },
    ],
    'https://x.test/en',
    'https://x.test/other'
  );
  ok(findings.some((f) => f.level === 'fail' && f.label.includes('Canonical')), 'expected fail');
});

// ── schema ──────────────────────────────────────────────────────────────

check('schema: broken JSON is a fail', () => {
  const scan = analyseJsonLd([{ raw: '{"@type": ', ok: false, error: 'Unexpected end' }]);
  ok(scan.findings.some((f) => f.level === 'fail'), 'expected fail');
});

check('schema: product without offers is a fail', () => {
  const scan = analyseJsonLd([
    { raw: JSON.stringify({ '@type': 'Product', name: 'Hat' }), ok: true },
  ]);
  ok(
    scan.findings.some((f) => f.level === 'fail' && f.label.includes('offers')),
    'expected offers fail'
  );
});

check('schema: organization plus website is quiet', () => {
  const scan = analyseJsonLd([
    {
      raw: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [{ '@type': 'Organization', name: 'X' }, { '@type': 'WebSite', name: 'X' }],
      }),
      ok: true,
    },
  ]);
  ok(scan.types.includes('Organization'), 'types');
  ok(scan.types.includes('WebSite'), 'types');
  ok(!scan.findings.some((f) => f.level === 'fail'), 'no fail');
});

check('schema: faqpage is flagged as retired', () => {
  const scan = analyseJsonLd([{ raw: JSON.stringify({ '@type': 'FAQPage' }), ok: true }]);
  ok(scan.findings.some((f) => f.label.includes('FAQPage')), 'expected faq note');
});

// ── og ──────────────────────────────────────────────────────────────────

function pngHeader(width, height) {
  const buffer = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return new Uint8Array(buffer);
}

function jpegHeader(width, height) {
  const buffer = Buffer.alloc(24);
  buffer[0] = 0xff;
  buffer[1] = 0xd8;
  buffer[2] = 0xff;
  buffer[3] = 0xc0;
  buffer[4] = 0;
  buffer[5] = 17;
  buffer[6] = 8;
  buffer.writeUInt16BE(height, 7);
  buffer.writeUInt16BE(width, 9);
  return new Uint8Array(buffer);
}

check('image: png dimensions read from the header', () => {
  const size = imageSize(pngHeader(1200, 630));
  eq(size.width, 1200, 'width');
  eq(size.height, 630, 'height');
  eq(size.type, 'PNG', 'type');
});

check('image: jpeg dimensions read from SOF0', () => {
  const size = imageSize(jpegHeader(800, 400));
  eq(size.width, 800, 'width');
  eq(size.height, 400, 'height');
  eq(size.type, 'JPEG', 'type');
});

check('og: tags are extracted by property and name', () => {
  const tags = extractOg(
    `<meta property="og:title" content="T"><meta name="twitter:card" content="summary">` +
      `<meta property="og:image" content="https://x.test/a.png">`
  );
  eq(tags['og:title'], 'T', 'og:title');
  eq(tags['twitter:card'], 'summary', 'twitter:card');
  eq(tags['og:image'], 'https://x.test/a.png', 'og:image');
});

check('og: relative image path is a fail', () => {
  const tags = { 'og:title': 'T', 'og:image': '/a.png' };
  const findings = analyseOg(tags, {
    pageUrl: 'https://x.test/',
    canonical: null,
    image: null,
    imageUrl: 'https://x.test/a.png',
  });
  ok(
    findings.some((f) => f.level === 'fail' && f.label.includes('relative')),
    'expected relative fail'
  );
});

check('og: a complete set is clean', () => {
  const tags = {
    'og:title': 'Site audit for freelancers',
    'og:description': 'Run ten checks on any page and hand the client something they can act on.',
    'og:image': 'https://x.test/card.png',
    'og:site_name': 'MooseTools',
    'og:url': 'https://x.test/',
    'og:type': 'website',
    'twitter:card': 'summary_large_image',
  };
  const findings = analyseOg(tags, {
    pageUrl: 'https://x.test/',
    canonical: 'https://x.test/',
    image: { width: 1200, height: 630, bytes: 180_000, type: 'PNG' },
    imageUrl: 'https://x.test/card.png',
  });
  ok(!findings.some((f) => f.level === 'fail' || f.level === 'warn'), 'no warn, no fail');
});

const sampleResult = {
  finalUrl: 'https://client-site.com/services/',
  host: 'client-site.com',
  score: 87,
  grade: 'Needs work',
  counts: { high: 0, medium: 2, low: 1 },
  fetchedAt: '2026-12-10T08:31:00.000Z',
  issues: [
    {
      id: 'meta-description',
      label: 'Missing meta description',
      severity: 'medium',
      detail: 'No description tag. Google writes the snippet itself, usually badly.',
    },
    {
      id: 'h1',
      label: 'Several H1s',
      severity: 'medium',
      detail: '3 <h1> elements on one page.',
    },
    {
      id: 'img-alt',
      label: 'Images without alt text',
      severity: 'low',
      detail: '7 of 12 images have no alt attribute.',
    },
  ],
};

(async () => {
  const encoded = await encodeSnapshot(snapshotFromResult(sampleResult));

  await checkAsync('share: round-trips a report', async () => {
    const back = await decodeSnapshot(encoded);
    ok(back, 'decoded');
    eq(back.h, 'client-site.com', 'host');
    eq(back.s, 87, 'score');
    eq(back.t, '2026-12-10', 'date is trimmed to a day');
    eq(back.i.length, 3, 'issue count');
    eq(back.i[0].se, 'medium', 'severity survives');
  });

  check('share: stays inside a pasteable URL', () => {
    ok(encoded.length < 1400, `encoded length ${encoded.length} should be under 1400`);
    ok(!/[+/=]/.test(encoded), 'no characters that need escaping in a query string');
  });

  check('share: caps at eight issues', () => {
    const many = {
      ...sampleResult,
      issues: Array.from({ length: 20 }, (_, index) => ({
        id: `rule-${index}`,
        label: `Rule ${index}`,
        severity: 'low',
        detail: 'x'.repeat(400),
      })),
    };
    eq(snapshotFromResult(many).i.length, 8, 'only eight issues kept');
    ok(snapshotFromResult(many).i[0].d.length <= 180, 'detail is truncated');
  });

  await checkAsync('share: rejects junk', async () => {
    eq(await decodeSnapshot(''), null, 'empty');
    eq(await decodeSnapshot('9abcdef'), null, 'unknown version');
    eq(await decodeSnapshot('2not-base64!!'), null, 'garbage payload');
    eq(await decodeSnapshot('1' + 'A'.repeat(6000)), null, 'over the length cap');
  });

  await checkAsync('share: an unreadable payload does not throw', async () => {
    const broken = await encodeSnapshot({ v: 1, u: 'x' });
    eq(await decodeSnapshot(broken), null, 'shape validation rejects partial objects');
  });

  // ---- 邮箱落库（lib/db.ts）----
  const db = require('../.tmp-audit/db.js');

  const clearDbEnv = () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUBSCRIBE_IP_SALT;
  };
  const stubFetch = (impl) => {
    const previous = global.fetch;
    global.fetch = impl;
    return () => { global.fetch = previous; };
  };
  // 预期失败的用例会把 console.error 打满屏幕，这里临时静音
  const quiet = async (fn) => {
    const previous = console.error;
    console.error = () => {};
    try { return await fn(); } finally { console.error = previous; }
  };
  const row = { email: 'lead@studio.com', context: 'report', checkedUrl: 'https://x.dev/', ipHash: 'abc' };

  check('db: table is namespaced', () => eq(db.TABLE, 'moose_subscribers', 'table name'));

  await checkAsync('db: unconfigured returns not-configured instead of throwing', async () => {
    clearDbEnv();
    eq(db.dbConfigured(), false, 'configured');
    const r = await db.insertSubscriber(row);
    eq(r.ok, false, 'ok');
    eq(r.code, 'not-configured', 'code');
  });

  await checkAsync('db: new row uses the namespaced endpoint and upsert header', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co/';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      seen = { url, init };
      return { ok: true, status: 201, json: async () => [{ id: 'x' }] };
    });
    try {
      const r = await db.insertSubscriber(row);
      eq(r.ok, true, 'ok');
      eq(r.isNew, true, 'isNew');
      eq(seen.url, 'https://demo.supabase.co/rest/v1/moose_subscribers?on_conflict=email', 'url');
      eq(seen.init.headers.apikey, 'sb_secret_test', 'apikey');
      ok(seen.init.headers.prefer.includes('resolution=ignore-duplicates'), 'prefer');
      ok(seen.init.headers.prefer.includes('return=representation'), 'prefer returns rows');
      const sent = JSON.parse(seen.init.body)[0];
      eq(sent.email, 'lead@studio.com', 'email');
      eq(sent.checked_url, 'https://x.dev/', 'checked_url');
      ok(sent.source === undefined, 'source left to the column default');
    } finally { restore(); clearDbEnv(); }
  });

  await checkAsync('db: duplicate is success with isNew=false', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const restore = stubFetch(async () => ({ ok: true, status: 201, json: async () => [] }));
    try {
      const r = await db.insertSubscriber(row);
      eq(r.ok, true, 'ok');
      eq(r.isNew, false, 'isNew');
    } finally { restore(); clearDbEnv(); }
  });

  await checkAsync('db: rejected write surfaces the status', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const restore = stubFetch(async () => ({ ok: false, status: 401, text: async () => '{"message":"bad key"}' }));
    try {
      const r = await quiet(() => db.insertSubscriber(row));
      eq(r.ok, false, 'ok');
      eq(r.code, 'upstream', 'code');
      eq(r.status, 401, 'status');
    } finally { restore(); clearDbEnv(); }
  });

  await checkAsync('db: network error is not a crash', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const restore = stubFetch(async () => { throw new Error('socket hang up'); });
    try {
      const r = await quiet(() => db.insertSubscriber(row));
      eq(r.ok, false, 'ok');
      eq(r.code, 'upstream', 'code');
    } finally { restore(); clearDbEnv(); }
  });

  await checkAsync('db: SUPABASE_SERVICE_KEY works as an alias', async () => {
    clearDbEnv();
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_KEY = 'sb_secret_alias';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      seen = init;
      return { ok: true, status: 201, json: async () => [] };
    });
    try {
      eq(db.dbConfigured(), true, 'configured through the alias');
      await db.insertSubscriber(row);
      eq(seen.headers.apikey, 'sb_secret_alias', 'alias key used');
    } finally { restore(); clearDbEnv(); }
  });

  check('db: ip is salted-hashed, and unsalted stores nothing', () => {
    clearDbEnv();
    eq(db.hashIp('1.2.3.4'), '', 'no salt means no hash');
    process.env.SUBSCRIBE_IP_SALT = 'pepper';
    const a = db.hashIp('1.2.3.4');
    const b = db.hashIp('1.2.3.4');
    const c = db.hashIp('1.2.3.5');
    eq(a.length, 32, 'truncated to 32 chars');
    ok(a === b, 'stable for the same ip');
    ok(a !== c, 'different ip, different hash');
    ok(!a.includes('1.2.3.4'), 'raw ip is not in the output');
    eq(db.hashIp('unknown'), '', 'unknown ip is not stored');
    clearDbEnv();
  });

  const shares = require('../.tmp-audit/shares.js');
  const validSnapshot = {
    v: 1,
    u: 'https://example.com/services',
    h: 'example.com',
    s: 82,
    g: 'Good',
    c: { h: 1, m: 0, l: 0 },
    t: '2026-12-17',
    i: [{ id: 'title', l: 'Title', se: 'high', d: 'Too short' }],
  };

  check('shares: ids are 8 base62 chars and unique', () => {
    const seen = new Set();
    for (let n = 0; n < 100; n += 1) {
      const id = shares.newShareId();
      ok(/^[A-Za-z0-9]{8}$/.test(id), `id shape: ${id}`);
      seen.add(id);
    }
    eq(seen.size, 100, 'no collisions in 100 ids');
  });

  check('shares: id validation rejects injection and wrong lengths', () => {
    ok(shares.isValidShareId('abc123'), '6 chars ok');
    ok(shares.isValidShareId('A1b2C3d4'), '8 chars ok');
    ok(!shares.isValidShareId('abc'), 'too short');
    ok(!shares.isValidShareId('a'.repeat(13)), 'too long');
    ok(!shares.isValidShareId('a/bc'), 'slash rejected');
    ok(!shares.isValidShareId('a.bc'), 'dot rejected');
    ok(!shares.isValidShareId("a' OR 1=1"), 'quote rejected');
  });

  await checkAsync('shares: unconfigured returns not-configured', async () => {
    clearDbEnv();
    const r = await shares.createShare(validSnapshot);
    eq(r.ok, false, 'ok');
    eq(r.code, 'not-configured', 'code');
  });

  await checkAsync('shares: create posts to moose_shares with the snapshot', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co/';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      seen = { url, init };
      return { ok: true, status: 201, text: async () => '', json: async () => [] };
    });
    try {
      const r = await shares.createShare(validSnapshot);
      eq(r.ok, true, 'ok');
      ok(/^[A-Za-z0-9]{8}$/.test(r.id), 'returned id');
      ok(seen.url.includes('/rest/v1/moose_shares'), 'table endpoint');
      const sent = JSON.parse(seen.init.body)[0];
      eq(sent.id, r.id, 'id echoed in body');
      eq(sent.payload.h, 'example.com', 'payload stored as jsonb');
    } finally { restore(); clearDbEnv(); }
  });

  await checkAsync('shares: primary-key collision retries with a new id', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let calls = 0;
    const restore = stubFetch(async () => {
      calls += 1;
      if (calls === 1) return { ok: false, status: 409, text: async () => 'duplicate' };
      return { ok: true, status: 201, text: async () => '', json: async () => [] };
    });
    try {
      const r = await shares.createShare(validSnapshot);
      eq(r.ok, true, 'ok after retry');
      eq(calls, 2, 'retried once');
    } finally { restore(); clearDbEnv(); }
  });

  await checkAsync('shares: getShare reads payload and rejects bad ids', async () => {
    clearDbEnv();
    eq(await shares.getShare('bad/id'), null, 'bad id short-circuits');

    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const restore = stubFetch(async (url) => {
      if (url.includes('missing')) return { ok: true, status: 200, json: async () => [] };
      return {
        ok: true,
        status: 200,
        json: async () => [{ payload: validSnapshot }],
      };
    });
    try {
      const found = await shares.getShare('abc12345');
      eq(found?.h, 'example.com', 'payload round-trips');
      eq(await shares.getShare('missing1'), null, 'empty row is null');
    } finally { restore(); clearDbEnv(); }
  });

  const auth = require('../.tmp-audit/auth.js');

  check('auth: session token round-trips the email', () => {
    const session = auth.sessionToken('Demo@Studio.com');
    eq(auth.verifySessionToken(session), 'demo@studio.com', 'session lowercases and verifies');
  });

  check('auth: tampered tokens are rejected', () => {
    const token = auth.sessionToken('a@b.com');
    const [body, sig] = token.split('.');
    eq(auth.verifySessionToken(`${body}.${sig.slice(0, -1)}x`), null, 'bad signature rejected');
    eq(auth.verifySessionToken(`${body}.wrong`), null, 'wrong signature rejected');
    eq(auth.verifySessionToken('garbage'), null, 'garbage rejected');
  });

  check('auth: an expired token does not verify', () => {
    delete process.env.AUTH_SECRET;
    delete process.env.SUBSCRIBE_TOKEN_SECRET;
    delete process.env.SUBSCRIBE_IP_SALT;
    const crypto = require('node:crypto');
    const payload = Buffer.from(
      JSON.stringify({ e: 'a@b.com', i: Date.now() - 40 * 864e5, exp: Date.now() - 1e5 })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', 'moosetools-dev-auth')
      .update(payload)
      .digest('base64url');
    eq(auth.verifySessionToken(`${payload}.${sig}`), null, 'expired rejected');
  });

  const password = require('../.tmp-audit/password.js');

  await checkAsync('password: hash verifies and wrong password is rejected', async () => {
    const hash = await password.hashPassword('correct-horse-123');
    ok(hash.startsWith('scrypt:'), 'hash is prefixed');
    eq(await password.verifyPassword('correct-horse-123', hash), true, 'correct password passes');
    eq(await password.verifyPassword('wrong-password', hash), false, 'wrong password rejected');
    eq(await password.verifyPassword('correct-horse-123', 'scrypt:a:b'), false, 'malformed hash rejected');
  });

  const users = require('../.tmp-audit/users.js');

  await checkAsync('users: unconfigured returns not-configured', async () => {
    clearDbEnv();
    delete process.env.SUPABASE_SERVICE_KEY;
    const created = await users.createPendingAccount('x@y.com', 'scrypt:a:b');
    eq(created.ok, false, 'create not ok');
    eq(created.code, 'not-configured', 'code');
    const authed = await users.authenticate('x@y.com', 'whatever');
    eq(authed.ok, false, 'login not ok');
    eq(authed.code, 'not-configured', 'code');
    eq(await users.findUserByEmail('x@y.com'), null, 'find returns null');
  });

  await checkAsync('users: createPendingAccount stores a hash, not the plaintext', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      seen = { url, init };
      return {
        ok: true,
        status: 201,
        json: async () => [
          {
            id: 'u1',
            email: 'x@y.com',
            credits: 25,
            plan: 'free',
            password_hash: 'scrypt:a:b',
            created_at: '2026-12-18T00:00:00Z',
            last_login_at: '2026-12-18T00:00:00Z',
            email_confirmed_at: '2026-12-18T00:00:00Z',
          },
        ],
      };
    });
    try {
      const r = await users.createPendingAccount('x@y.com', 'scrypt:a:b');
      eq(r.ok, true, 'ok');
      eq(r.user.credits, 25, 'credits');
      const sent = JSON.parse(seen.init.body)[0];
      eq(sent.password_hash, 'scrypt:a:b', 'hash stored');
      eq(sent.email_confirmed_at, null, 'stays unconfirmed');
      ok(!JSON.stringify(sent).includes('correct-horse'), 'plaintext not sent');
    } finally { restore(); clearDbEnv(); delete process.env.SUPABASE_SERVICE_KEY; }
  });

  await checkAsync('users: authenticate accepts the right password and rejects the wrong one', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const hash = await password.hashPassword('correct-horse-123');
    const row = {
      id: 'u1',
      email: 'x@y.com',
      credits: 25,
      plan: 'free',
      password_hash: hash,
      created_at: '2026-12-18T00:00:00Z',
      last_login_at: null,
      email_confirmed_at: null,
    };
    let patched = '';
    const restore = stubFetch(async (url, init) => {
      if ((init?.method ?? 'GET') === 'GET') {
        return { ok: true, status: 200, json: async () => [row] };
      }
      patched = url;
      return { ok: true, status: 200, json: async () => [{ ...row, last_login_at: new Date().toISOString() }] };
    });
    try {
      const good = await users.authenticate('x@y.com', 'correct-horse-123');
      eq(good.ok, true, 'correct password signs in');
      ok(patched.includes('moose_users'), 'last_login patched');

      const bad = await users.authenticate('x@y.com', 'nope-456');
      eq(bad.ok, false, 'wrong password rejected');
      eq(bad.code, 'invalid', 'invalid code');
    } finally { restore(); clearDbEnv(); delete process.env.SUPABASE_SERVICE_KEY; }
  });

  await checkAsync('users: spendCredits rejects insufficient balance without patching', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let patched = false;
    const restore = stubFetch(async (url, init) => {
      if ((init?.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'u1', email: 'x@y.com', credits: 3, plan: 'free', password_hash: 'h', created_at: '2026-12-18T00:00:00Z', last_login_at: null, email_confirmed_at: null },
          ],
        };
      }
      patched = true;
      return { ok: true, status: 200, json: async () => [] };
    });
    try {
      const r = await quiet(() => users.spendCredits('x@y.com', 5));
      eq(r.ok, false, 'not ok');
      eq(r.code, 'insufficient', 'insufficient');
      eq(patched, false, 'no patch on insufficient');
    } finally { restore(); clearDbEnv(); delete process.env.SUPABASE_SERVICE_KEY; }
  });

  await checkAsync('users: spendCredits deducts and returns the new balance', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      if ((init?.method ?? 'GET') === 'GET') {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'u1', email: 'x@y.com', credits: 10, plan: 'free', password_hash: 'h', created_at: '2026-12-18T00:00:00Z', last_login_at: null, email_confirmed_at: null },
          ],
        };
      }
      seen = { url, init };
      return { ok: true, status: 200, json: async () => [] };
    });
    try {
      const r = await users.spendCredits('x@y.com', 5);
      eq(r.ok, true, 'ok');
      eq(r.credits, 5, 'new balance');
      eq(JSON.parse(seen.init.body).credits, 5, 'patch credits');
    } finally { restore(); clearDbEnv(); delete process.env.SUPABASE_SERVICE_KEY; }
  });

  const history = require('../.tmp-audit/history.js');

  await checkAsync('history: unconfigured returns not-configured', async () => {
    clearDbEnv();
    delete process.env.SUPABASE_SERVICE_KEY;
    const rec = await history.recordCheck({
      email: 'x@y.com',
      url: 'https://x.com/',
      host: 'x.com',
      score: 80,
      grade: 'Good',
      issuesCount: 2,
      status: 200,
    });
    eq(rec.ok, false, 'record not ok');
    eq(rec.code, 'not-configured', 'code');
    const list = await history.listChecks('x@y.com');
    eq(list.ok, false, 'list not ok');
    eq(list.code, 'not-configured', 'code');
  });

  await checkAsync('history: record stores lowercased email and metadata', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co/';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      seen = { url, init };
      return { ok: true, status: 201, json: async () => [{ id: 'c1' }] };
    });
    try {
      const r = await history.recordCheck({
        email: 'X@Y.com',
        url: 'https://x.com/a',
        host: 'x.com',
        score: 72,
        grade: 'Needs work',
        issuesCount: 5,
        status: 200,
      });
      eq(r.ok, true, 'ok');
      const sent = JSON.parse(seen.init.body)[0];
      eq(sent.user_email, 'x@y.com', 'email lowercased');
      eq(sent.score, 72, 'score');
      eq(sent.issues_count, 5, 'issues count');
      eq(sent.share_id, null, 'share id null');
    } finally {
      restore();
      clearDbEnv();
      delete process.env.SUPABASE_SERVICE_KEY;
    }
  });

  await checkAsync('history: list maps rows newest-first', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const restore = stubFetch(async (url) => {
      ok(url.includes('moose_checks'), 'table');
      return {
        ok: true,
        status: 200,
        json: async () => [
          { id: 'c2', user_email: 'x@y.com', url: 'https://x.com/b', host: 'x.com', score: 60, grade: 'Risky', issues_count: 3, status: 200, share_id: null, created_at: '2026-12-18T02:00:00Z' },
          { id: 'c1', user_email: 'x@y.com', url: 'https://x.com/a', host: 'x.com', score: 80, grade: 'Good', issues_count: 1, status: 200, share_id: 'ab12', created_at: '2026-12-18T01:00:00Z' },
        ],
      };
    });
    try {
      const r = await history.listChecks('X@Y.com', 20);
      eq(r.ok, true, 'ok');
      eq(r.rows.length, 2, 'rows');
      eq(r.rows[0].id, 'c2', 'newest first');
      eq(r.rows[0].issuesCount, 3, 'issues mapped');
      eq(r.rows[1].shareId, 'ab12', 'share id mapped');
    } finally {
      restore();
      clearDbEnv();
      delete process.env.SUPABASE_SERVICE_KEY;
    }
  });

  // ---- 计划档位（lib/limits.ts）----
  const limits = require('../.tmp-audit/limits.js');

  check('limits: normalizePlan falls back to free for unknown plans', () => {
    eq(limits.normalizePlan('agency'), 'agency', 'agency');
    eq(limits.normalizePlan('solo'), 'solo', 'solo');
    eq(limits.normalizePlan('nope'), 'free', 'unknown -> free');
    eq(limits.normalizePlan(null), 'free', 'null -> free');
  });

  check('limits: pro gate and per-plan quotas', () => {
    eq(limits.isPro('free'), false, 'free is not pro');
    eq(limits.isPro('solo'), true, 'solo is pro');
    eq(limits.isPro('agency'), true, 'agency is pro');
    eq(limits.limitsFor('solo').maxSites, 10, 'solo sites');
    eq(limits.limitsFor('solo').maxPages, 500, 'solo pages');
    eq(limits.limitsFor('solo').schedule, 'weekly', 'solo weekly');
    eq(limits.limitsFor('agency').maxSites, 50, 'agency sites');
    eq(limits.limitsFor('agency').whiteLabel, true, 'agency white label');
  });

  check('limits: planAtLeast compares by rank', () => {
    eq(limits.planAtLeast('agency', 'solo'), true, 'agency >= solo');
    eq(limits.planAtLeast('solo', 'solo'), true, 'solo >= solo');
    eq(limits.planAtLeast('free', 'solo'), false, 'free < solo');
    eq(limits.planAtLeast('solo', 'agency'), false, 'solo < agency');
  });

  // ---- 历史保留（lib/retention.ts）----
  const retention = require('../.tmp-audit/retention.js');
  const DAY_MS = 24 * 60 * 60 * 1000;

  check('retention: cutoff matches the plan retention days', () => {
    const now = new Date('2026-12-18T00:00:00Z');
    eq(Math.round((now - retention.retentionCutoff('free', now)) / DAY_MS), 30, 'free 30 days');
    eq(Math.round((now - retention.retentionCutoff('solo', now)) / DAY_MS), 90, 'solo 90 days');
    eq(Math.round((now - retention.retentionCutoff('agency', now)) / DAY_MS), 730, 'agency 730 days');
  });

  // ---- 爬取对比（lib/diff.ts）----
  const { diffCrawls } = require('../.tmp-audit/diff.js');

  const mkIssue = (id) => ({ id, label: id, severity: 'high', detail: 'detail' });
  const mkPage = (url, score, issues) => ({
    id: '',
    crawlId: '',
    url,
    status: 200,
    score,
    grade: '',
    issuesCount: issues.length,
    high: 0,
    medium: 0,
    low: 0,
    issues,
    worst: [],
    ms: 0,
    error: null,
  });

  check('diff: classifies fixed / new / still issues and score moves', () => {
    const previous = [
      mkPage('https://x.com/a', 70, [mkIssue('title'), mkIssue('h1')]),
      mkPage('https://x.com/c', 60, [mkIssue('alt')]),
    ];
    const current = [
      mkPage('https://x.com/a', 82, [mkIssue('h1')]),
      mkPage('https://x.com/b', 55, [mkIssue('img')]),
    ];

    const diff = diffCrawls({
      previous,
      current,
      previousStartedAt: '2026-12-10T00:00:00Z',
      currentStartedAt: '2026-12-17T00:00:00Z',
      previousAverage: 65,
      currentAverage: 69,
    });

    eq(diff.hasPrevious, true, 'has previous');
    eq(diff.scoreDelta, 4, 'average score delta');
    eq(diff.pagesImproved, 1, 'improved');
    eq(diff.pagesRegressed, 0, 'regressed');
    eq(diff.pagesAdded, 1, 'added');
    eq(diff.pagesRemoved, 1, 'removed');
    eq(diff.fixedIssues, 2, 'fixed: title + alt');
    eq(diff.newIssues, 1, 'new: img');
    eq(diff.stillIssues, 1, 'still: h1');

    const pageA = diff.pages.find((p) => p.url === 'https://x.com/a');
    eq(pageA.status, 'changed', 'a changed');
    eq(pageA.scoreDelta, 12, 'a score delta');
    eq(pageA.fixed.map((i) => i.id).join(','), 'title', 'a fixed');
    eq(pageA.still.map((i) => i.id).join(','), 'h1', 'a still');
    eq(diff.pages.find((p) => p.url === 'https://x.com/b').status, 'added', 'b added');
    eq(diff.pages.find((p) => p.url === 'https://x.com/c').status, 'removed', 'c removed');
  });

  check('diff: empty previous crawl reports no comparison', () => {
    const diff = diffCrawls({
      previous: [],
      current: [mkPage('https://x.com/a', 80, [mkIssue('h1')])],
      previousStartedAt: null,
      currentStartedAt: '2026-12-17T00:00:00Z',
      previousAverage: null,
      currentAverage: 80,
    });
    eq(diff.hasPrevious, false, 'no previous');
    eq(diff.scoreDelta, null, 'no delta');
    eq(diff.newIssues, 1, 'single page issue counted as new');
  });

  // ---- 站点与爬取仓储（lib/sites.ts）----
  const sites = require('../.tmp-audit/sites.js');

  await checkAsync('sites: unconfigured returns not-configured', async () => {
    clearDbEnv();
    delete process.env.SUPABASE_SERVICE_KEY;
    const added = await sites.addSite('x@y.com', { url: 'https://x.com', host: 'x.com', plan: 'free', schedule: 'weekly' });
    eq(added.ok, false, 'add not ok');
    eq(added.code, 'not-configured', 'code');
    const list = await sites.listSites('x@y.com');
    eq(list.ok, false, 'list not ok');
    eq(list.code, 'not-configured', 'code');
  });

  await checkAsync('sites: addSite writes lowercased email to namespaced table', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co/';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    let seen = null;
    const restore = stubFetch(async (url, init) => {
      seen = { url, init };
      return { ok: true, status: 201, json: async () => [{ id: 's1', user_email: 'x@y.com', host: 'x.com', url: 'https://x.com', plan: 'solo', schedule: 'weekly', last_crawled_at: null, created_at: '2026-12-18T00:00:00Z' }] };
    });
    try {
      const r = await sites.addSite('X@Y.com', { url: 'https://x.com', host: 'x.com', plan: 'solo', schedule: 'weekly' });
      eq(r.ok, true, 'ok');
      ok(seen.url.includes('moose_sites'), 'table namespaced');
      const sent = JSON.parse(seen.init.body)[0];
      eq(sent.user_email, 'x@y.com', 'email lowercased');
      eq(sent.host, 'x.com', 'host');
      eq(sent.plan, 'solo', 'plan snapshot');
    } finally {
      restore();
      clearDbEnv();
      delete process.env.SUPABASE_SERVICE_KEY;
    }
  });

  await checkAsync('sites: listSites maps rows and latest crawl per site', async () => {
    process.env.SUPABASE_URL = 'https://demo.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
    const restore = stubFetch(async (url) => {
      if (url.includes('moose_crawls')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            { id: 'c2', user_email: 'x@y.com', site_id: 's1', host: 'x.com', started_at: '2026-12-18T02:00:00Z', finished_at: '2026-12-18T02:01:00Z', status: 'done', page_count: 4, average_score: 81, grade: 'Good', summary: null, trigger: 'manual' },
            { id: 'c1', user_email: 'x@y.com', site_id: 's1', host: 'x.com', started_at: '2026-12-11T02:00:00Z', finished_at: '2026-12-11T02:01:00Z', status: 'done', page_count: 3, average_score: 70, grade: 'Needs work', summary: null, trigger: 'cron' },
          ],
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => [
          { id: 's1', user_email: 'x@y.com', host: 'x.com', url: 'https://x.com', plan: 'solo', schedule: 'weekly', last_crawled_at: '2026-12-18T02:01:00Z', created_at: '2026-12-10T00:00:00Z' },
        ],
      };
    });
    try {
      const r = await sites.listSites('X@Y.com');
      eq(r.ok, true, 'ok');
      eq(r.data.length, 1, 'one site');
      eq(r.data[0].lastCrawl?.id, 'c2', 'latest crawl attached');
      eq(r.data[0].lastCrawl?.averageScore, 81, 'latest score');
    } finally {
      restore();
      clearDbEnv();
      delete process.env.SUPABASE_SERVICE_KEY;
    }
  });

  check('admin: bucketByDay fills empty days and drops rows outside the window', () => {
    const now = new Date('2026-12-21T10:00:00Z');
    const buckets = bucketByDay(
      ['2026-12-21T09:00:00Z', '2026-12-19T23:00:00Z', '2026-11-01T00:00:00Z', null],
      3,
      now
    );
    eq(buckets.length, 3, 'three days');
    eq(buckets[0].date, '2026-12-19', 'starts two days back');
    eq(buckets[0].count, 1, 'one on the 19th');
    eq(buckets[1].count, 0, 'empty day is zero');
    eq(buckets[2].count, 1, 'one today');
  });

  check('admin: summarizePlans always exposes the three tiers', () => {
    const plans = summarizePlans([{ plan: 'solo' }, { plan: 'solo' }, { plan: null }]);
    eq(plans.solo, 2, 'solo count');
    eq(plans.free, 1, 'null counts as free');
    eq(plans.agency, 0, 'agency present as zero');
  });

  check('admin: summarizeHosts ranks by volume and averages scores', () => {
    const hosts = summarizeHosts(
      [
        { host: 'A.com', score: 80 },
        { host: 'a.com', score: 90 },
        { host: 'b.com', score: 60 },
        { host: null, score: 50 },
      ],
      2
    );
    eq(hosts.length, 2, 'limited to two');
    eq(hosts[0].host, 'a.com', 'host folded to lower case and first by volume');
    eq(hosts[0].checks, 2, 'two checks');
    eq(hosts[0].avgScore, 85, 'average score');
  });

  check('admin: averageScore returns null without scores', () => {
    eq(averageScore([]), null, 'empty list');
    eq(averageScore([{ score: null }, { score: 71 }]), 71, 'null rows ignored');
  });

  check('admin: isAdminAccount honours the flag then ADMIN_EMAILS', () => {
    eq(isAdminAccount({ email: 'x@y.com', isAdmin: true }, ''), true, 'flag wins');
    eq(isAdminAccount({ email: 'X@Y.com', isAdmin: false }, ' a@b.com , x@y.com '), true, 'env list, case folded');
    eq(isAdminAccount({ email: 'x@y.com', isAdmin: false }, 'a@b.com'), false, 'not listed');
    eq(isAdminAccount({ email: 'x@y.com' }, ''), false, 'defaults to false');
  });

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail === 0 ? 0 : 1);
})();