import { parseHtml, type JsonLdBlock } from '../html';
import { fetchText, finding, stateOf, type Fact, type Finding, type Inspection } from './core';

type Node = Record<string, unknown>;

function collectNodes(value: unknown, out: Node[]): void {
  if (Array.isArray(value)) {
    for (const item of value) collectNodes(item, out);
    return;
  }
  if (!value || typeof value !== 'object') return;
  const node = value as Node;
  if (node['@type']) out.push(node);
  for (const key of ['@graph', 'mainEntity', 'itemListElement', 'hasPart']) {
    if (key in node) collectNodes(node[key], out);
  }
}

export function typesOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string');
  return [];
}

export type SchemaScan = { findings: Finding[]; types: string[]; nodes: Node[] };

export function analyseJsonLd(blocks: JsonLdBlock[]): SchemaScan {
  const findings: Finding[] = [];
  const nodes: Node[] = [];
  const types: string[] = [];

  const broken = blocks.filter((block) => !block.ok);
  for (const block of broken.slice(0, 2)) {
    findings.push(
      finding(
        'fail',
        'A JSON-LD block is not valid JSON',
        `${block.error ?? 'Parse error'}. One broken block is ignored entirely, so the entities inside it never exist as far as Google is concerned.`
      )
    );
  }

  for (const block of blocks) {
    if (!block.ok) continue;
    try {
      collectNodes(JSON.parse(block.raw), nodes);
    } catch {
      // 已在上面报过
    }
  }

  for (const node of nodes) {
    for (const type of typesOf(node['@type'])) {
      if (!types.includes(type)) types.push(type);
    }
  }

  if (blocks.length === 0) {
    findings.push(
      finding(
        'warn',
        'No JSON-LD on this page',
        'Not every page needs it, but the homepage usually should carry Organization and WebSite so the brand can be resolved as an entity.'
      )
    );
    return { findings, types, nodes };
  }

  if (types.length === 0 && broken.length === 0) {
    findings.push(
      finding(
        'warn',
        'JSON-LD present but no @type',
        'The block parses but declares no typed node, so it describes nothing.'
      )
    );
  }

  const has = (type: string) => types.some((candidate) => candidate.toLowerCase() === type.toLowerCase());

  if (!has('Organization') && !has('LocalBusiness') && !has('Person')) {
    findings.push(
      finding(
        'warn',
        'No Organization or Person node',
        'Without an entity node there is nothing tying the site to a name, a logo and a sameAs list. This is the cheapest way to be understood as a brand.'
      )
    );
  }

  if (!has('WebSite')) {
    findings.push(
      finding('warn', 'No WebSite node', 'WebSite carries the site name and the sitelinks search box.')
    );
  }

  for (const node of nodes.filter((item) => typesOf(item['@type']).includes('Product'))) {
    const offers = node.offers as Node | Node[] | undefined;
    const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
    const priced = offerList.filter((offer) => offer && (offer.price || offer.priceSpecification));
    if (offerList.length === 0) {
      findings.push(
        finding(
          'fail',
          'Product without offers',
          'A Product node with no offers is ineligible for merchant listings. Add price, priceCurrency and availability.'
        )
      );
    } else if (priced.length === 0) {
      findings.push(
        finding('fail', 'Product offers have no price', 'price and priceCurrency are both required.')
      );
    }
  }

  for (const node of nodes.filter((item) =>
    typesOf(item['@type']).some((type) => ['Article', 'BlogPosting', 'NewsArticle'].includes(type))
  )) {
    const missing: string[] = [];
    if (!node.author) missing.push('author');
    if (!node.datePublished) missing.push('datePublished');
    if (missing.length > 0) {
      findings.push(
        finding(
          'warn',
          `Article missing ${missing.join(' and ')}`,
          'Both are required for article rich results, and datePublished is what shows the article is current.'
        )
      );
    }
  }

  if (has('FAQPage')) {
    findings.push(
      finding(
        'warn',
        'FAQPage markup is mostly decorative now',
        'Google retired FAQ rich results for ordinary sites in 2023 — only authoritative government and health sites still get them. Harmless to keep, pointless to add.'
      )
    );
  }

  if (has('HowTo')) {
    findings.push(
      finding('warn', 'HowTo markup retired', 'HowTo rich results were removed in 2023. The markup is dead weight.')
    );
  }

  for (const node of nodes.filter((item) => typesOf(item['@type']).includes('BreadcrumbList'))) {
    const items = node.itemListElement;
    if (!Array.isArray(items) || items.length < 2) {
      findings.push(
        finding('warn', 'BreadcrumbList with fewer than two items', 'A breadcrumb of one level is not a trail.')
      );
    }
  }

  for (const node of nodes.filter((item) => typesOf(item['@type']).includes('LocalBusiness'))) {
    if (!node.address) {
      findings.push(
        finding(
          'fail',
          'LocalBusiness without address',
          'Address, telephone and openingHours are what local results are built from.'
        )
      );
    }
  }

  if (findings.length === 0) {
    findings.push(
      finding('good', 'Markup is consistent', `Typed nodes: ${types.slice(0, 6).join(', ')}.`)
    );
  }

  return { findings, types, nodes };
}

export async function runSchema(input: string): Promise<Inspection> {
  const fetched = await fetchText(input);

  if (fetched.status >= 400) {
    return {
      kind: 'schema',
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
  const { findings, types } = analyseJsonLd(page.jsonLd);

  const facts: Fact[] = [
    { label: 'JSON-LD blocks', value: String(page.jsonLd.length) },
    { label: 'Types found', value: types.length ? types.join(', ') : 'none', mono: true },
    {
      label: 'Parsed cleanly',
      value: `${page.jsonLd.filter((block) => block.ok).length} / ${page.jsonLd.length}`,
      mono: true,
    },
  ];

  return {
    kind: 'schema',
    target: fetched.finalUrl,
    headline: String(types.length),
    headlineLabel: types.length === 1 ? 'schema type' : 'schema types',
    state: stateOf(findings),
    findings,
    facts,
  };
}