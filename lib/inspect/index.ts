import { InspectError, KINDS, normalizeTarget, type Inspection, type Kind } from './core';
import { runHreflang } from './hreflang';
import { runOg } from './og';
import { runRedirect } from './redirect';
import { runRobots } from './robots';
import { runSchema } from './schema';
import { runSitemap } from './sitemap';

export { KINDS, InspectError };
export type { Inspection, Kind };

export const INSPECTORS: Record<Kind, (input: string) => Promise<Inspection>> = {
  robots: runRobots,
  sitemap: runSitemap,
  redirect: runRedirect,
  hreflang: runHreflang,
  schema: runSchema,
  og: runOg,
};

export type KindMeta = {
  kind: Kind;
  name: string;
  nav: string;
  /** 用作链接文字的说法，带 "checker" 这种真正会被搜的词 */
  anchor: string;
  h1: string;
  lead: string;
  why: string;
  placeholder: string;
  example: string;
  /** robots 与 sitemap 只看域名，其余看具体页面 */
  scope: 'domain' | 'page';
};

export const KIND_META: Record<Kind, KindMeta> = {
  robots: {
    kind: 'robots',
    name: 'Robots.txt auditor',
    nav: 'robots.txt',
    anchor: 'robots.txt checker',
    h1: 'robots.txt, read the way a crawler reads it.',
    lead: 'Which paths are blocked, which asset rules will quietly break rendering, and whether a staging rule shipped to production.',
    why: 'One stray `Disallow: /` takes an entire site out of the index, and nobody notices for weeks because the site still works perfectly in a browser.',
    placeholder: 'example.com',
    example: 'github.com',
    scope: 'domain',
  },
  sitemap: {
    kind: 'sitemap',
    name: 'Sitemap auditor',
    nav: 'Sitemap',
    anchor: 'sitemap checker',
    h1: 'What is in the sitemap, and what is already dead.',
    lead: 'Finds the file where robots.txt points, then fetches the first entries to see whether they still answer 200.',
    why: 'Sitemaps rot silently. Pages get deleted, slugs get renamed, and the file keeps advertising URLs that now return 404 — the fastest way to lose crawl budget.',
    placeholder: 'example.com',
    example: 'vercel.com',
    scope: 'domain',
  },
  redirect: {
    kind: 'redirect',
    name: 'Redirect chain auditor',
    nav: 'Redirects',
    anchor: 'redirect checker',
    h1: 'Every hop between the URL and the page.',
    lead: 'Follows the chain one request at a time and shows the status code, the destination and the cost of each hop.',
    why: 'A 302 where a 301 belongs, or a chain that crosses three hops, wastes crawl budget and splits the link equity you already paid for.',
    placeholder: 'example.com/old-page',
    example: 'http://github.com',
    scope: 'page',
  },
  hreflang: {
    kind: 'hreflang',
    name: 'hreflang auditor',
    nav: 'hreflang',
    anchor: 'hreflang checker',
    h1: 'The hreflang cluster, checked for the four bugs that void it.',
    lead: 'Missing self-reference, missing x-default, malformed codes, and a canonical that points outside the cluster.',
    why: 'A single missing self-reference invalidates the entire set, and the site keeps serving the wrong language to the wrong country with no error anywhere.',
    placeholder: 'example.com/fr',
    example: 'apple.com',
    scope: 'page',
  },
  schema: {
    kind: 'schema',
    name: 'Structured data auditor',
    nav: 'Schema',
    anchor: 'structured data checker',
    h1: 'Structured data, checked against what actually earns a rich result.',
    lead: 'Parses every JSON-LD block, lists the types it finds, and flags the required fields that are missing or the markup that has been retired.',
    why: 'Google ignores a node that is missing a required field rather than showing a degraded version. The markup looks fine in the source and does nothing in the SERP.',
    placeholder: 'example.com/product',
    example: 'stripe.com',
    scope: 'page',
  },
  og: {
    kind: 'og',
    name: 'Link preview auditor',
    nav: 'Link preview',
    anchor: 'link preview checker',
    h1: 'See the card before your client pastes the link.',
    lead: 'Renders the preview from the tags and measures the image, because a 400×400 PNG looks fine in the file manager and grey in Slack.',
    why: 'This is the only piece of a launch that the client sees before they see the site. It is also the piece everyone forgets until the link is already in a group chat.',
    placeholder: 'example.com',
    example: 'linear.app',
    scope: 'page',
  },
};

export function metaFor(kind: string): KindMeta {
  const meta = KIND_META[kind as Kind];
  if (!meta) throw new InspectError('unknown-kind', 'Unknown check.', 404);
  return meta;
}

export async function inspect(kind: string, rawTarget: string): Promise<Inspection> {
  const meta = metaFor(kind);
  const target = normalizeTarget(rawTarget);
  const runner = INSPECTORS[meta.kind];
  return runner(target);
}