import { parseHtml, type HreflangRef } from '../html';
import { fetchText, finding, stateOf, type Fact, type Finding, type Inspection } from './core';

const CODE = /^([a-z]{2,3})(-[a-z]{4})?(-([a-z]{2}|\d{3}))?$/i;

function bare(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return url;
  }
}

export function analyseHreflang(
  entries: HreflangRef[],
  pageUrl: string,
  canonical: string | null
): Finding[] {
  const findings: Finding[] = [];

  if (entries.length === 0) {
    findings.push(
      finding(
        'good',
        'No hreflang tags',
        'Correct for a single-language site. Only add these when you actually serve translated or regional variants.'
      )
    );
    return findings;
  }

  const invalid = entries.filter((entry) => entry.lang !== 'x-default' && !CODE.test(entry.lang));
  if (invalid.length > 0) {
    findings.push(
      finding(
        'fail',
        `${invalid.length} malformed language code${invalid.length === 1 ? '' : 's'}`,
        `Not valid BCP 47: ${invalid
          .map((entry) => entry.lang)
          .slice(0, 5)
          .join(', ')}. Use forms like en, en-GB, pt-BR or x-default.`
      )
    );
  }

  const seen = new Map<string, number>();
  for (const entry of entries) {
    const key = entry.lang.toLowerCase();
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const duplicates = [...seen.entries()].filter(([, count]) => count > 1);
  if (duplicates.length > 0) {
    findings.push(
      finding(
        'warn',
        `${duplicates.length} duplicated language code${duplicates.length === 1 ? '' : 's'}`,
        `Declared more than once: ${duplicates.map(([lang]) => lang).join(', ')}. Crawlers drop the ambiguity rather than pick one.`
      )
    );
  }

  const hasDefault = entries.some((entry) => entry.lang.toLowerCase() === 'x-default');
  if (!hasDefault) {
    findings.push(
      finding(
        'warn',
        'No x-default',
        'x-default is the page served to everyone you did not target — unmatched languages, crawlers, the signup flow. Without it, some visitors land on whichever variant ranks first.'
      )
    );
  }

  const selfHref = bare(pageUrl);
  const selfReference = entries.some((entry) => bare(entry.href) === selfHref);
  if (!selfReference) {
    findings.push(
      finding(
        'fail',
        'No self-referencing hreflang',
        `Every page in the set must list itself, including this URL. Missing it is the single most common hreflang bug and it voids the whole cluster.`
      )
    );
  }

  if (entries.length === 1) {
    findings.push(
      finding(
        'warn',
        'Only one entry',
        'A cluster of one does nothing. hreflang needs at least two variants to mean anything.'
      )
    );
  }

  const hosts = new Set(entries.map((entry) => new URL(entry.href, pageUrl).host));
  if (hosts.size > 1) {
    findings.push(
      finding(
        'good',
        `Spans ${hosts.size} hosts`,
        `Targets: ${[...hosts].join(', ')}. Cross-domain hreflang needs the tags on every host, not just this one.`
      )
    );
  }

  if (canonical) {
    const canon = bare(new URL(canonical, pageUrl).toString());
    if (canon !== selfHref && !entries.some((entry) => bare(entry.href) === canon)) {
      findings.push(
        finding(
          'fail',
          'Canonical points outside the hreflang set',
          `Canonical is ${canon}, which none of the hreflang entries list. The canonical and the language cluster now contradict each other and Google follows the canonical.`
        )
      );
    }
  }

  return findings;
}

export async function runHreflang(input: string): Promise<Inspection> {
  const fetched = await fetchText(input);

  if (fetched.status >= 400) {
    return {
      kind: 'hreflang',
      target: input,
      headline: String(fetched.status),
      headlineLabel: 'page did not load',
      state: 'fail',
      findings: [
        finding('fail', `The page answered HTTP ${fetched.status}`, 'Nothing to inspect until it loads.'),
      ],
      facts: [{ label: 'Status', value: String(fetched.status), mono: true }],
    };
  }

  const page = parseHtml(fetched.body, fetched.finalUrl, fetched.bytes);
  const findings = analyseHreflang(page.hreflang, fetched.finalUrl, page.canonical);

  const facts: Fact[] = [
    { label: 'Tags found', value: String(page.hreflang.length) },
    { label: 'Canonical', value: page.canonical ?? 'none declared', mono: true },
    { label: 'Page language', value: page.lang ?? 'not set on <html>', mono: true },
  ];

  if (!page.lang) {
    findings.push(
      finding(
        'warn',
        '<html lang> is missing',
        'Screen readers pick a voice from this attribute, and browsers pick hyphenation rules. One word fixes it.'
      )
    );
  }

  return {
    kind: 'hreflang',
    target: fetched.finalUrl,
    headline: String(page.hreflang.length),
    headlineLabel: 'hreflang tags',
    state: stateOf(findings),
    findings,
    facts,
    sample: page.hreflang.slice(0, 12).map((entry, index) => ({
      n: String(index + 1).padStart(2, '0'),
      url: entry.href,
      status: entry.lang,
    })),
  };
}