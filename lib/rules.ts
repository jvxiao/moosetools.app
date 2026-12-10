import type { PageFacts } from './html';

export type Severity = 'high' | 'medium' | 'low';

export type Issue = {
  /** 规则 id，diff 时用它做匹配键 */
  id: string;
  label: string;
  severity: Severity;
  /** 这一页具体发生了什么，带数字 */
  detail: string;
  /** 为什么这是问题 */
  why: string;
  /** 怎么修 */
  fix: string;
  /** 最多 5 条示例，页面地址或资源地址 */
  examples?: string[];
};

export type AuditContext = {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  redirects: string[];
  deadLinks: { url: string; status: number }[];
  linksChecked: number;
  /** 同一站内出现过的 title 数，单页检查时为 1 */
  titleCounts?: Record<string, number>;
};

export const SEVERITY_WEIGHT: Record<Severity, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

function cap(list: string[], n = 5): string[] {
  return list.slice(0, n);
}

function lengthNote(value: string, min: number, max: number): string | null {
  if (value.length < min) return `only ${value.length} characters, under the ${min} that search results show`;
  if (value.length > max) return `${value.length} characters, past the ~${max} where it gets truncated`;
  return null;
}

export function runRules(facts: PageFacts, ctx: AuditContext): Issue[] {
  const issues: Issue[] = [];

  // 页面本身打不开时，其余检查没有意义
  if (ctx.status >= 400) {
    return [
      {
        id: 'page-status',
        label: 'Page does not load',
        severity: 'high',
        detail: `The server answered HTTP ${ctx.status}.`,
        why: 'Every link pointing here is a dead end, and search engines will drop the URL.',
        fix:
          ctx.status === 404
            ? 'Restore the page, or 301 it to the closest live equivalent.'
            : 'Check the server logs — this is usually a crash, a bad rewrite rule, or a rate-limit block.',
        examples: [ctx.finalUrl],
      },
    ];
  }

  // 1 · title
  if (!facts.title) {
    issues.push({
      id: 'title',
      label: 'Missing page title',
      severity: 'high',
      detail: 'The page has no <title> element.',
      why: 'The title is what a search result shows and what a browser tab says. Without it the page is effectively nameless.',
      fix: 'Add a unique <title> of roughly 30–60 characters that names the page, not just the brand.',
    });
  } else {
    const note = lengthNote(facts.title, 15, 60);
    if (note) {
      issues.push({
        id: 'title',
        label: 'Title length is off',
        severity: 'low',
        detail: `"${facts.title}" — ${note}.`,
        why: 'Too short wastes ranking signal; too long gets cut off mid-sentence in results.',
        fix: 'Aim for 30–60 characters and put the distinguishing words first.',
      });
    }
  }

  // 2 · meta description
  if (!facts.metaDescription) {
    issues.push({
      id: 'meta-description',
      label: 'Missing meta description',
      severity: 'medium',
      detail: 'No <meta name="description"> on the page.',
      why: 'Search engines fall back to scraping body text, which rarely reads like a pitch.',
      fix: 'Write 120–155 characters that say what the page offers and who it is for.',
    });
  } else {
    const note = lengthNote(facts.metaDescription, 70, 160);
    if (note) {
      issues.push({
        id: 'meta-description',
        label: 'Meta description length is off',
        severity: 'low',
        detail: `${note}.`,
        why: 'Short descriptions look thin next to competitors; long ones get truncated.',
        fix: 'Target 120–155 characters.',
      });
    }
  }

  // 3 · heading structure
  if (facts.h1.length === 0) {
    issues.push({
      id: 'heading-structure',
      label: 'No H1 on the page',
      severity: 'medium',
      detail: 'No non-empty <h1> was found.',
      why: 'The H1 is the page’s own statement of what it is about. Assistive tech and crawlers both rely on it.',
      fix: 'Add exactly one <h1> that matches the page’s purpose.',
    });
  } else if (facts.h1.length > 1) {
    issues.push({
      id: 'heading-structure',
      label: 'More than one H1',
      severity: 'medium',
      detail: `${facts.h1.length} H1 elements: ${facts.h1.map((t) => `"${t}"`).join(', ')}.`,
      why: 'Multiple H1s flatten the outline, so nothing on the page reads as the main subject.',
      fix: 'Keep one H1 and demote the rest to H2.',
    });
  }

  // 4 · canonical
  if (!facts.canonical) {
    issues.push({
      id: 'canonical',
      label: 'No canonical URL',
      severity: 'high',
      detail: 'No <link rel="canonical"> on the page.',
      why: 'Without it, every tracking parameter and alternate path competes with itself in the index.',
      fix: `Add <link rel="canonical" href="${ctx.finalUrl}"> — the clean, final URL.`,
    });
  } else {
    let canonicalHost: string | null = null;
    try {
      canonicalHost = new URL(facts.canonical, ctx.finalUrl).host;
    } catch {
      canonicalHost = null;
    }
    if (!canonicalHost) {
      issues.push({
        id: 'canonical',
        label: 'Canonical URL is malformed',
        severity: 'high',
        detail: `"${facts.canonical}" cannot be parsed as a URL.`,
        why: 'A broken canonical is ignored, which silently disables the whole point of having one.',
        fix: 'Use an absolute URL, including the scheme.',
        examples: [facts.canonical],
      });
    } else if (ctx.redirects.length > 1 && canonicalHost === new URL(ctx.finalUrl).host) {
      // 跳转后的页面又把自己的最终地址声明为 canonical，属于正常，不报
    } else if (canonicalHost !== new URL(ctx.finalUrl).host) {
      issues.push({
        id: 'canonical',
        label: 'Canonical points to another domain',
        severity: 'high',
        detail: `This page declares "${facts.canonical}" as its canonical, a different host.`,
        why: 'If that is a mistake, the page is asking search engines to drop it in favour of someone else’s URL.',
        fix: 'Point the canonical at this page’s own final URL, unless the content genuinely lives elsewhere.',
        examples: [facts.canonical],
      });
    }
  }

  // 5 · noindex
  if (facts.robots && /\bnoindex\b/.test(facts.robots)) {
    issues.push({
      id: 'noindex',
      label: 'Page is marked noindex',
      severity: 'high',
      detail: `<meta name="robots" content="${facts.robots}"> is set.`,
      why: 'This is the single most common reason a page ranks for nothing after a deploy that “looked fine”.',
      fix: 'Remove noindex unless the exclusion is intentional — staging config shipped to production is the usual cause.',
    });
  }

  // 6 · image alt
  if (facts.imagesWithoutAlt > 0) {
    issues.push({
      id: 'image-alt',
      label: 'Images without alt text',
      severity: 'low',
      detail: `${facts.imagesWithoutAlt} of ${facts.images.length} images have no alt attribute at all.`,
      why: 'Screen readers announce nothing, and image search has no text to index.',
      fix: 'Add alt text that describes the image, or alt="" for purely decorative images.',
      examples: cap(facts.images, 3),
    });
  }

  // 7 · dead internal links
  if (ctx.deadLinks.length > 0) {
    issues.push({
      id: 'internal-404',
      label: 'Broken internal links',
      severity: 'high',
      detail: `${ctx.deadLinks.length} of ${ctx.linksChecked} internal links checked returned an error.`,
      why: 'Each one is a visitor hitting a wall, and a crawl budget spent on nothing.',
      fix: 'Update or remove the links, or add a 301 if the target moved.',
      examples: cap(ctx.deadLinks.map((l) => `${l.status} · ${l.url}`)),
    });
  }

  // 8 · redirect chain
  // redirects 里第一项是原始 URL，所以真正的跳转次数是 length - 1。
  const hops = Math.max(0, ctx.redirects.length - 1);
  if (hops > 1) {
    issues.push({
      id: 'redirect-chain',
      label: 'Redirect chain',
      severity: 'medium',
      detail: `The URL passes through ${hops} redirects before loading.`,
      why: 'Every hop costs latency for the visitor and dilutes what the crawler passes on.',
      fix: 'Point the first URL straight at the final destination.',
      examples: cap(ctx.redirects),
    });
  } else if (hops === 1) {
    const from = ctx.redirects[0];
    const to = ctx.finalUrl;
    if (from && to && from.replace(/\/$/, '') === to.replace(/\/$/, '')) {
      issues.push({
        id: 'redirect-chain',
        label: 'Trailing slash redirect',
        severity: 'low',
        detail: 'The URL redirects to itself with a different trailing slash.',
        why: 'Two URLs for one page, and every inbound link pays for a round trip.',
        fix: 'Pick one form and link to it consistently.',
        examples: [from, to],
      });
    }
  }

  // 9 · mixed content
  if (facts.insecureResources.length > 0) {
    issues.push({
      id: 'mixed-content',
      label: 'Insecure resources on an HTTPS page',
      severity: 'high',
      detail: `${facts.insecureResources.length} resources are loaded over plain HTTP.`,
      why: 'Browsers block or downgrade these, and the padlock in the address bar is the first thing a client checks.',
      fix: 'Serve them over HTTPS, or use protocol-relative URLs only if the origin supports it.',
      examples: cap(facts.insecureResources),
    });
  }

  // 10 · structured data
  const brokenLd = facts.jsonLd.filter((block) => !block.ok);
  if (brokenLd.length > 0) {
    issues.push({
      id: 'structured-data',
      label: 'Invalid JSON-LD',
      severity: 'medium',
      detail: `${brokenLd.length} of ${facts.jsonLd.length} JSON-LD blocks fail to parse.`,
      why: 'A single syntax error makes the whole block invisible to search engines, usually without any visible symptom on the page.',
      fix: 'Validate the block and remove trailing commas or unescaped quotes.',
      examples: cap(brokenLd.map((b) => b.error ?? 'parse error')),
    });
  }

  return issues;
}