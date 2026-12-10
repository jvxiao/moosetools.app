const { parseHtml } = require('../.tmp-audit/html.js');
const { runRules } = require('../.tmp-audit/rules.js');
const { scoreIssues } = require('../.tmp-audit/score.js');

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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail === 0 ? 0 : 1);