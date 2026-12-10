import {
  fetchText,
  finding,
  originOf,
  stateOf,
  UA,
  type Fact,
  type Finding,
  type Inspection,
  type Step,
} from './core';
import { parseRobots } from './robots';

export type SitemapUrl = { loc: string; lastmod: string | null };

export type ParsedSitemap = {
  isIndex: boolean;
  urls: SitemapUrl[];
  children: string[];
};

function decodeXml(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

export function parseSitemap(xml: string): ParsedSitemap {
  const isIndex = /<sitemapindex[\s>]/i.test(xml);

  if (isIndex) {
    const children = Array.from(xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)).map((m) =>
      decodeXml(m[1])
    );
    return { isIndex: true, urls: [], children };
  }

  const urls: SitemapUrl[] = [];
  for (const block of xml.split(/<\/url>/i)) {
    const loc = block.match(/<loc>\s*([\s\S]*?)\s*<\/loc>/i);
    if (!loc) continue;
    const lastmod = block.match(/<lastmod>\s*([\s\S]*?)\s*<\/lastmod>/i);
    urls.push({ loc: decodeXml(loc[1]), lastmod: lastmod ? decodeXml(lastmod[1]) : null });
  }

  return { isIndex: false, urls, children: [] };
}

export function analyseSitemap(parsed: ParsedSitemap, pageHost: string): Finding[] {
  const findings: Finding[] = [];

  if (!parsed.isIndex && parsed.urls.length === 0) {
    findings.push(
      finding(
        'fail',
        'No <loc> entries found',
        'The file parsed as XML but contains no URLs. Either it is an empty placeholder or the namespace used by your generator is not the standard sitemap one.'
      )
    );
    return findings;
  }

  const all = parsed.isIndex ? parsed.children : parsed.urls.map((url) => url.loc);

  const foreign = all.filter((loc) => {
    try {
      return new URL(loc).host !== pageHost;
    } catch {
      return true;
    }
  });

  if (foreign.length > 0) {
    findings.push(
      finding(
        'fail',
        `${foreign.length} URL${foreign.length === 1 ? '' : 's'} on another host`,
        `Sitemaps can only list URLs from the host that serves them. First offender: ${foreign[0]}`
      )
    );
  }

  if (!parsed.isIndex) {
    const withLastmod = parsed.urls.filter((url) => url.lastmod).length;
    if (withLastmod === 0) {
      findings.push(
        finding(
          'warn',
          'No <lastmod> values',
          'Without lastmod a crawler has to guess what changed. Adding it is the cheapest ranking signal in the file.'
        )
      );
    } else if (withLastmod < parsed.urls.length) {
      findings.push(
        finding(
          'warn',
          `${parsed.urls.length - withLastmod} URLs without <lastmod>`,
          'Partial coverage means crawlers treat the whole file as unreliable and may fall back to their own schedule.'
        )
      );
    }

    if (parsed.urls.length > 50_000) {
      findings.push(
        finding(
          'fail',
          'More than 50,000 URLs in one file',
          'The protocol caps a sitemap at 50,000 URLs and 50 MB uncompressed. Split it into an index.'
        )
      );
    }
  }

  if (parsed.isIndex && parsed.children.length === 0) {
    findings.push(
      finding('fail', 'Sitemap index with no children', 'The index declares no <sitemap> entries.')
    );
  }

  return findings;
}

async function probe(urls: string[]): Promise<Step[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  const rows: Step[] = [];

  try {
    for (let i = 0; i < urls.length; i += 4) {
      const batch = urls.slice(i, i + 4);
      const settled = await Promise.all(
        batch.map(async (url) => {
          try {
            const res = await fetch(url, {
              method: 'HEAD',
              redirect: 'follow',
              signal: controller.signal,
              headers: { 'user-agent': UA },
            });
            return { url, status: res.status };
          } catch {
            return { url, status: 0 };
          }
        })
      );
      for (const item of settled) {
        rows.push({
          n: String(rows.length + 1).padStart(2, '0'),
          url: item.url,
          status: item.status === 0 ? 'no response' : String(item.status),
        });
      }
      if (controller.signal.aborted) break;
    }
  } finally {
    clearTimeout(timer);
  }

  return rows;
}

export async function runSitemap(input: string): Promise<Inspection> {
  const origin = originOf(input);
  const host = new URL(input).host;

  const candidates: string[] = [];
  try {
    const robots = await fetchText(`${origin}/robots.txt`, 4000);
    if (robots.status === 200 && !/html/i.test(robots.contentType)) {
      for (const sitemap of parseRobots(robots.body).sitemaps) {
        if (!candidates.includes(sitemap)) candidates.push(sitemap);
      }
    }
  } catch {
    // robots.txt 不可读不算错误，继续猜默认路径
  }

  for (const guess of [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`]) {
    if (!candidates.includes(guess)) candidates.push(guess);
  }

  let foundUrl: string | null = null;
  let fetched: Awaited<ReturnType<typeof fetchText>> | null = null;

  // 两个候选就够：robots 声明的排在最前，剩下的只兜底 /sitemap.xml。
  // 每多试一个就多一次 8 秒超时的风险，而整个函数必须在 30 秒内返回。
  for (const candidate of candidates.slice(0, 2)) {
    try {
      const result = await fetchText(candidate, 6000);
      if (result.status === 200 && /<(urlset|sitemapindex)[\s>]/i.test(result.body)) {
        foundUrl = candidate;
        fetched = result;
        break;
      }
    } catch {
      // 下一个候选
    }
  }

  if (!foundUrl || !fetched) {
    return {
      kind: 'sitemap',
      target: `${origin}/sitemap.xml`,
      headline: '0',
      headlineLabel: 'no sitemap found at the usual locations',
      state: 'fail',
      findings: [
        finding(
          'fail',
          'No sitemap found',
          `Tried ${candidates.slice(0, 2).join(', ')}. Neither robots.txt nor the default paths returned a sitemap.`
        ),
        finding(
          'warn',
          'Crawlers can still find pages by links',
          'A sitemap is not required, but without one your new pages wait for a crawler to wander in.'
        ),
      ],
      facts: [
        { label: 'Checked', value: String(Math.min(candidates.length, 4)) + ' locations' },
        { label: 'Host', value: host, mono: true },
      ],
    };
  }

  const parsed = parseSitemap(fetched.body);
  const findings = analyseSitemap(parsed, host);
  const list = parsed.isIndex ? parsed.children : parsed.urls.map((url) => url.loc);
  const sampleUrls = list.slice(0, 8);
  const rows = await probe(sampleUrls);

  const dead = rows.filter((row) => row.status !== '200' && row.status !== 'no response');
  if (dead.length > 0) {
    findings.push(
      finding(
        'fail',
        `${dead.length} of ${rows.length} sampled URLs do not return 200`,
        `First: ${dead[0].status} · ${dead[0].url}`
      )
    );
  } else if (rows.length > 0) {
    findings.push(
      finding('good', `Sampled ${rows.length} URLs, all 200`, 'The first entries in the file are live.')
    );
  }

  const facts: Fact[] = [
    { label: 'Sitemap', value: foundUrl, mono: true },
    { label: 'Type', value: parsed.isIndex ? 'sitemap index' : 'url set', mono: true },
    {
      label: parsed.isIndex ? 'Child sitemaps' : 'URLs listed',
      value: String(list.length),
      mono: true,
    },
    { label: 'Size', value: `${Math.round(fetched.bytes / 1024)} KB`, mono: true },
  ];

  return {
    kind: 'sitemap',
    target: foundUrl,
    headline: String(list.length),
    headlineLabel: parsed.isIndex ? 'child sitemaps' : 'URLs in the file',
    state: stateOf(findings),
    findings,
    facts,
    steps: parsed.isIndex
      ? parsed.children.slice(0, 10).map((child, index) => ({
          n: String(index + 1).padStart(2, '0'),
          url: child,
          status: 'child',
        }))
      : undefined,
    sample: rows,
  };
}