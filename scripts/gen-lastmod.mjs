#!/usr/bin/env node
/**
 * 从 git 历史算出每个路由的真实最后修改日期，写进 lib/lastmod.json。
 *
 * 为什么需要这个：手写的 REVISED 表只有一条纪律在支撑——「改了就记得来改日期」。
 * 漏一次，sitemap 就在撒谎；改一次不相关的文件，日期又不变，同样是撒谎。
 * git 知道真相：某条路由对应的源文件最后一次被改动是哪天。
 *
 * 几个刻意的选择：
 * - 只能在有 git 的机器上跑，产出的 JSON 要提交。Vercel 的构建容器没有 git，
 *   所以 build 里调用它必须是「跑失败也不影响构建」，而不是 as any 式硬依赖。
 * - 只认改动，不认部署。日期相同就保留旧值，避免为了一个空格把全站刷成今天。
 * - 找不到 git 时**不覆盖**已有文件，原样退出 0。
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outFile = join(root, 'lib', 'lastmod.json');

/** 路由 → 影响它的源文件。共用代码（评分、规则、样式）算进所有受影响的页面。 */
const SHARED = ['app/globals.css', 'app/layout.tsx', 'components/Nav.tsx', 'components/Footer.tsx'];
const AUDIT_ENGINE = ['lib/audit.ts', 'lib/rules.ts', 'lib/score.ts', 'lib/html.ts'];

const KINDS = ['robots', 'sitemap', 'redirect', 'hreflang', 'schema', 'og'];

const ROUTES = {
  '/': ['app/page.tsx', ...SHARED, 'components/SubscribeForm.tsx'],
  '/site-audit/': [
    'app/site-audit/page.tsx',
    'components/SiteAudit.tsx',
    'components/CheckLinks.tsx',
    ...AUDIT_ENGINE,
    ...SHARED,
  ],
  '/sample/': ['app/sample/page.tsx', 'components/SiteScan.tsx', 'lib/sample.ts', ...AUDIT_ENGINE, ...SHARED],
  '/tools/': ['app/tools/page.tsx', 'lib/tools.ts', ...SHARED],
  '/pricing/': ['app/pricing/page.tsx', 'lib/plans.ts', 'components/PlanCard.tsx', ...SHARED],
  '/guides/': ['app/guides/page.tsx', 'lib/guides.ts', ...SHARED],
  '/vs/': ['app/vs/page.tsx', 'lib/compare.ts', ...SHARED],
  '/about/': ['app/about/page.tsx', ...SHARED],
  '/changelog/': ['app/changelog/page.tsx', ...SHARED],
  '/privacy/': ['app/privacy/page.tsx', ...SHARED],
  '/terms/': ['app/terms/page.tsx', ...SHARED],
  '/tools/json-formatter/': [
    'app/tools/json-formatter/page.tsx',
    'components/JsonFormatter.tsx',
    'lib/jsonlint.ts',
    ...SHARED,
  ],
};

// 内容型页面按 slug 一条条算：改了一篇文章不该把另外两篇的日期也推到现在
const GUIDES = ['order-of-fixes', 'canonical-tags', 'lastmod-is-a-promise'];
const COMPARES = ['screaming-frog', 'pagespeed', 'ahrefs'];

for (const slug of GUIDES) {
  ROUTES[`/guides/${slug}/`] = [
    'app/guides/[slug]/page.tsx',
    'lib/guides.ts',
    'app/globals.css',
    'components/Nav.tsx',
    'components/Footer.tsx',
  ];
}

for (const slug of COMPARES) {
  ROUTES[`/vs/${slug}/`] = [
    'app/vs/[slug]/page.tsx',
    'lib/compare.ts',
    'app/globals.css',
    'components/Nav.tsx',
    'components/Footer.tsx',
  ];
}

for (const kind of KINDS) {
  ROUTES[`/check/${kind}/`] = [
    'app/check/[kind]/page.tsx',
    `lib/inspect/${kind}.ts`,
    'lib/inspect/core.ts',
    'lib/inspect/guides.ts',
    'components/Inspector.tsx',
    ...SHARED,
  ];
}

function lastCommit(file) {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', file], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

let previous = {};
if (existsSync(outFile)) {
  try {
    previous = JSON.parse(readFileSync(outFile, 'utf8'));
  } catch {
    previous = {};
  }
}

// git 不可用（比如在 Vercel 构建容器里）时就别动文件：已有日期比没有强
try {
  execFileSync('git', ['rev-parse', '--is-inside-work-tree'], {
    cwd: root,
    stdio: ['ignore', 'ignore', 'ignore'],
  });
} catch {
  console.log('[lastmod] no git here, leaving lib/lastmod.json as it is');
  process.exit(0);
}

const next = {};
let changed = 0;

for (const [route, files] of Object.entries(ROUTES)) {
  const dates = files.map(lastCommit).filter(Boolean).sort();
  const date = dates.length ? dates[dates.length - 1] : previous[route] ?? null;
  if (!date) continue;
  next[route] = date;
  if (previous[route] !== date) changed += 1;
}

writeFileSync(outFile, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
console.log(`[lastmod] ${Object.keys(next).length} routes, ${changed} changed`);