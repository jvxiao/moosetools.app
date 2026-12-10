import {
  finding,
  stateOf,
  type Fact,
  type Finding,
  type Inspection,
  type Step,
} from './core';

export type Hop = { url: string; status: number; location: string | null; ms: number };

const MAX_HOPS = 6;

function stripSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export function analyseChain(hops: Hop[], startUrl: string): Finding[] {
  const findings: Finding[] = [];
  const final = hops[hops.length - 1];
  const redirects = hops.filter((hop) => hop.status >= 300 && hop.status < 400);

  if (hops.length === 0) return findings;

  if (final.status === 0) {
    findings.push(
      finding(
        'fail',
        'The chain broke before the end',
        `${final.url} never answered, so nothing downstream of it can be judged.`
      )
    );
    return findings;
  }

  if (final.status >= 400) {
    findings.push(
      finding(
        'fail',
        `The chain ends on HTTP ${final.status}`,
        'Every link to this URL is now a dead end, including the ones in your sitemap and your client’s email signature.'
      )
    );
  }

  if (redirects.length === 0) {
    findings.push(finding('good', 'No redirects', 'The URL answers directly.'));
  }

  if (redirects.length > 2) {
    findings.push(
      finding(
        'warn',
        `${redirects.length} hops before the final page`,
        'Each hop costs a round trip and dilutes what the crawler passes on. Point the first URL straight at the destination.'
      )
    );
  }

  const start = new URL(startUrl);
  const end = new URL(final.url);

  if (start.protocol === 'http:' && end.protocol === 'https:') {
    findings.push(
      finding('good', 'Upgrades to HTTPS', 'Plain HTTP is redirected to the secure origin — correct.')
    );
  } else if (start.protocol === 'https:' && end.protocol === 'http:') {
    findings.push(
      finding('fail', 'Downgrades to plain HTTP', 'The secure URL sends visitors to an insecure one.')
    );
  }

  const softCodes = redirects.filter((hop) => hop.status === 302 || hop.status === 307);
  if (softCodes.length > 0 && redirects.length > 0) {
    findings.push(
      finding(
        'warn',
        `Temporary status code (${softCodes[0].status}) on a permanent-looking move`,
        '302 and 307 tell crawlers to keep the old URL. If this redirect is meant to last, use 301 or 308.'
      )
    );
  }

  const sameHost = start.host === end.host;
  const sameProtocol = start.protocol === end.protocol;
  const changedPath = stripSlash(start.pathname) !== stripSlash(end.pathname);

  // http→https 理所当然同路径同主机，不能算「重复 URL」
  if (sameHost && sameProtocol && !changedPath && start.toString() !== end.toString()) {
    findings.push(
      finding(
        'warn',
        'Redirects to the same path on the same host',
        'Usually a trailing slash or www mismatch. Two URLs for one page, and every inbound link pays a round trip.'
      )
    );
  }

  if (!sameHost) {
    findings.push(
      finding('good', 'Cross-domain redirect', `Ends on ${end.host}. Expected if you moved domains.`)
    );
  }

  return findings;
}

async function fetchHop(url: string): Promise<{ status: number; location: string | null }> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; MooseCheck/0.1)' },
        signal: AbortSignal.timeout(8000),
      });
      return { status: res.status, location: res.headers.get('location') };
    } catch {
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
  return { status: 0, location: null };
}

export async function runRedirect(input: string): Promise<Inspection> {
  const hops: Hop[] = [];
  const seen = new Set<string>();
  let current = input;
  let loop = false;

  for (let i = 0; i <= MAX_HOPS; i += 1) {
    if (seen.has(current)) {
      loop = true;
      break;
    }
    seen.add(current);

    const started = Date.now();
    const { status, location } = await fetchHop(current);
    hops.push({ url: current, status, location, ms: Date.now() - started });

    if (status === 0) break;

    if (status >= 300 && status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    break;
  }

  // 连不上就是连不上，不能因为「没有跳转」就报 section 通过
  if (hops[0].status === 0) {
    return {
      kind: 'redirect',
      target: input,
      headline: '0',
      headlineLabel: 'the first request never completed',
      state: 'fail',
      findings: [
        finding(
          'fail',
          'Could not connect to that URL',
          'Two attempts, both failed before a status line came back. The host may be offline, refusing this user agent, or only reachable over IPv6.'
        ),
      ],
      facts: [
        { label: 'Target', value: input, mono: true },
        { label: 'Attempts', value: '2' },
      ],
      steps: hops.map((hop, index) => ({
        n: String(index + 1).padStart(2, '0'),
        url: hop.url,
        status: 'no response',
        note: `${hop.ms} ms`,
      })),
    };
  }

  const findings = analyseChain(hops, input);

  if (loop) {
    findings.push(
      finding(
        'fail',
        'Redirect loop',
        'The chain returns to a URL it already visited. Browsers give up with ERR_TOO_MANY_REDIRECTS.'
      )
    );
  }
  if (hops.length > MAX_HOPS) {
    findings.push(
      finding('fail', `More than ${MAX_HOPS} redirects`, 'Stopped following. Almost certainly a loop.')
    );
  }

  const final = hops[hops.length - 1];
  const steps: Step[] = hops.map((hop, index) => ({
    n: String(index + 1).padStart(2, '0'),
    url: hop.url,
    status: hop.status === 0 ? 'no response' : String(hop.status),
    note: hop.status === 0 ? 'connection failed' : `${hop.ms} ms`,
  }));

  const facts: Fact[] = [
    { label: 'Final URL', value: final?.url ?? input, mono: true },
    {
      label: 'Redirects',
      value: String(hops.filter((hop) => hop.status >= 300 && hop.status < 400).length),
    },
    { label: 'Final status', value: final ? String(final.status || 'no response') : '—', mono: true },
  ];

  return {
    kind: 'redirect',
    target: input,
    headline: String(Math.max(0, hops.filter((h) => h.status >= 300 && h.status < 400).length)),
    headlineLabel: 'hop' + (hops.filter((h) => h.status >= 300 && h.status < 400).length === 1 ? '' : 's'),
    state: stateOf(findings),
    findings,
    facts,
    steps,
  };
}