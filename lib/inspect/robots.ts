import {
  fetchText,
  finding,
  originOf,
  stateOf,
  type Fact,
  type Finding,
  type Inspection,
} from './core';

export type RobotsRule = { type: 'allow' | 'disallow'; path: string };
export type RobotsGroup = { agents: string[]; rules: RobotsRule[] };

export type ParsedRobots = {
  groups: RobotsGroup[];
  sitemaps: string[];
  crawlDelay: number | null;
  lineCount: number;
};

export function parseRobots(text: string): ParsedRobots {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  let crawlDelay: number | null = null;
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;

  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) {
      lastWasAgent = false;
      continue;
    }

    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();

    if (field === 'user-agent') {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }

    lastWasAgent = false;

    if (field === 'sitemap') {
      if (value) sitemaps.push(value);
      continue;
    }

    if (field === 'crawl-delay') {
      const n = Number(value);
      if (Number.isFinite(n)) crawlDelay = n;
      continue;
    }

    if ((field === 'allow' || field === 'disallow') && current) {
      // `Disallow:` 后面留空是「不禁止任何路径」的合法写法，忽略
      if (value) current.rules.push({ type: field, path: value });
    }
  }

  return { groups, sitemaps, crawlDelay, lineCount: lines.length };
}

function wildcardBlocksAssets(group: RobotsGroup): string[] {
  const patterns = [/\.css/i, /\.js(\?|$)/i, /\.woff2?(\?|$)/i, /_next\//i, /\/static\//i];
  return group.rules
    .filter((rule) => rule.type === 'disallow')
    .map((rule) => rule.path)
    .filter((path) => patterns.some((re) => re.test(path)));
}

export function analyseRobots(parsed: ParsedRobots): Finding[] {
  const findings: Finding[] = [];
  const star = parsed.groups.find((group) => group.agents.includes('*'));

  if (!star) {
    findings.push(
      finding(
        'warn',
        'No rules for user-agent: *',
        'Every crawler not named explicitly falls back to allow-everything. Fine if that is what you want, but say it on purpose.'
      )
    );
  }

  if (star) {
    const blanket = star.rules.find(
      (rule) => rule.type === 'disallow' && (rule.path === '/' || rule.path === '/*')
    );
    if (blanket) {
      findings.push(
        finding(
          'fail',
          'Disallow: / blocks the whole site',
          star.rules.some((r) => r.type === 'allow')
            ? 'There are Allow exceptions, but the blanket rule still stops most of the site being indexed. Usually a staging config that shipped.'
            : 'Nothing will be indexed while this line is in the file. Check whether a staging robots.txt was deployed to production.'
        )
      );
    }

    const blockedAssets = wildcardBlocksAssets(star);
    if (blockedAssets.length > 0) {
      findings.push(
        finding(
          'warn',
          'Crawlers are told not to fetch render-blocking assets',
          `Blocked: ${blockedAssets.slice(0, 4).join(', ')}. Google needs CSS and JS to render the page; blocking them means it judges your site on raw HTML.`
        )
      );
    }
  }

  if (parsed.sitemaps.length === 0) {
    findings.push(
      finding(
        'warn',
        'No Sitemap: line',
        'Declaring the sitemap here is how crawlers find it without guessing. One line, no downside.'
      )
    );
  }

  if (parsed.crawlDelay !== null) {
    findings.push(
      finding(
        'good',
        'Crawl-delay is set (and mostly ignored)',
        `crawl-delay: ${parsed.crawlDelay}. Google ignores this directive; use Search Console crawl settings instead if you need throttling.`
      )
    );
  }

  const named = parsed.groups
    .filter((group) => !group.agents.includes('*'))
    .flatMap((group) => group.agents);
  if (named.length > 0) {
    findings.push(
      finding(
        'good',
        `${named.length} named crawler rule${named.length === 1 ? '' : 's'}`,
        `Explicitly addressed: ${Array.from(new Set(named)).slice(0, 8).join(', ')}.`
      )
    );
  }

  return findings;
}

export async function runRobots(input: string): Promise<Inspection> {
  const target = new URL(`https://${new URL(input).host}`);
  const robotsUrl = `${originOf(target.toString())}/robots.txt`;

  const fetched = await fetchText(robotsUrl);

  const facts: Fact[] = [
    { label: 'Requested', value: robotsUrl, mono: true },
    { label: 'Status', value: String(fetched.status), mono: true },
    { label: 'Content-Type', value: fetched.contentType.split(';')[0] || 'unknown', mono: true },
    { label: 'Size', value: `${fetched.bytes} bytes`, mono: true },
  ];

  if (fetched.status === 404) {
    return {
      kind: 'robots',
      target: robotsUrl,
      headline: '404',
      headlineLabel: 'no robots.txt — everything is crawlable',
      state: 'warn',
      findings: [
        finding(
          'warn',
          'No robots.txt at the domain root',
          'A missing file means allow-all, which is legal and often fine. It also means you cannot point crawlers at a sitemap from here.'
        ),
      ],
      facts,
    };
  }

  if (fetched.status >= 400) {
    return {
      kind: 'robots',
      target: robotsUrl,
      headline: String(fetched.status),
      headlineLabel: 'the file did not load',
      state: 'fail',
      findings: [
        finding(
          'fail',
          `robots.txt answered HTTP ${fetched.status}`,
          'Some crawlers treat a server error as "disallow everything" for a while. A 5xx here can quietly remove a site from the index.'
        ),
      ],
      facts,
    };
  }

  if (/html/i.test(fetched.contentType)) {
    return {
      kind: 'robots',
      target: robotsUrl,
      headline: 'HTML',
      headlineLabel: 'the request fell through to a page',
      state: 'fail',
      findings: [
        finding(
          'fail',
          'robots.txt returns an HTML page',
          'The server is rewriting unknown paths to the app shell. Crawlers will parse this as garbage and may ignore your real rules entirely.'
        ),
      ],
      facts,
    };
  }

  const parsed = parseRobots(fetched.body);
  const findings = analyseRobots(parsed);
  const ruleCount = parsed.groups.reduce((sum, group) => sum + group.rules.length, 0);

  return {
    kind: 'robots',
    target: robotsUrl,
    headline: String(parsed.groups.length),
    headlineLabel: `rule group${parsed.groups.length === 1 ? '' : 's'}, ${ruleCount} directive${ruleCount === 1 ? '' : 's'}`,
    state: stateOf(findings),
    findings,
    facts: [
      ...facts,
      { label: 'Groups', value: String(parsed.groups.length) },
      { label: 'Rules', value: String(ruleCount) },
      { label: 'Sitemaps declared', value: parsed.sitemaps.length ? parsed.sitemaps.join(', ') : 'none', mono: true },
    ],
  };
}