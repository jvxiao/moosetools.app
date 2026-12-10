/**
 * 极简 HTML 提取器。
 *
 * 目标不是实现一个浏览器，而是从服务端拿到的原始 HTML 里稳定取出我们检查需要的
 * 那几个字段。刻意不引入 cheerio / jsdom：一个规则集只读十几个字段，不值得为它
 * 增加几百 KB 依赖和一个解析器升级面。
 *
 * 已知取舍：不理解注释、CDATA、<template> 里的内容会照常被扫到。对体检场景够用。
 */

export type ImageRef = { src: string; alt: string | null };
export type LinkRef = { href: string; external: boolean };
export type JsonLdBlock = { raw: string; ok: boolean; error?: string };
export type HreflangRef = { lang: string; href: string };

export type PageFacts = {
  title: string | null;
  metaDescription: string | null;
  h1: string[];
  canonical: string | null;
  robots: string | null;
  lang: string | null;
  images: string[];
  imagesWithoutAlt: number;
  links: LinkRef[];
  jsonLd: JsonLdBlock[];
  hreflang: HreflangRef[];
  insecureResources: string[];
  wordCount: number;
  bytes: number;
};

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
  '#x27': "'",
};

function decodeEntities(input: string): string {
  return input
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
      const key = code.toLowerCase();
      if (ENTITIES[key]) return ENTITIES[key];
      if (key.startsWith('#x')) {
        const n = parseInt(key.slice(2), 16);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      if (key.startsWith('#')) {
        const n = parseInt(key.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : match;
      }
      return match;
    });
}

/** 从单个标签里取属性值，三个引号形态都认。属性不存在返回 null，存在但为空返回 ''。 */
export function attr(tag: string, name: string): string | null {
  const re = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return null;
  const raw = m[2] ?? m[3] ?? m[4] ?? '';
  return decodeEntities(raw).trim();
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function collectTags(html: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
  return html.match(re) ?? [];
}

export function parseHtml(html: string, pageUrl: string, bytes: number): PageFacts {
  const base = new URL(pageUrl);

  // JSON-LD 必须先于去噪提取：它本身就住在 <script> 里
  const jsonLd: JsonLdBlock[] = [];
  const ldRe =
    /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRe.exec(html)) !== null) {
    const raw = ldMatch[1].trim();
    if (!raw) continue;
    try {
      JSON.parse(raw);
      jsonLd.push({ raw, ok: true });
    } catch (error) {
      jsonLd.push({ raw, ok: false, error: (error as Error).message });
    }
  }

  // 去掉脚本、样式与内联 SVG：它们的内容是代码，不是页面的元信息。
  // 不这么做的话，字符串里的 '<h1>' 会被当成标题，模板里的 img 会被当成图片。
  const scan = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ');

  const titleMatch = scan.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) || null : null;

  let metaDescription: string | null = null;
  let robots: string | null = null;
  let canonical: string | null = null;
  const hreflang: HreflangRef[] = [];

  for (const tag of collectTags(scan, 'meta')) {
    const name = (attr(tag, 'name') ?? attr(tag, 'property') ?? '').toLowerCase();
    const content = attr(tag, 'content');
    if (content === null) continue;
    if (name === 'description' && metaDescription === null) metaDescription = content;
    if (name === 'robots') robots = content.toLowerCase();
  }

  for (const tag of collectTags(scan, 'link')) {
    const rel = (attr(tag, 'rel') ?? '').toLowerCase();
    const href = attr(tag, 'href');
    if (!href) continue;
    if (rel === 'canonical' && canonical === null) canonical = href;
    if (rel === 'alternate') {
      const lang = attr(tag, 'hreflang');
      if (lang) hreflang.push({ lang, href });
    }
  }

  const h1: string[] = [];
  const h1Re = /<h1\b[^>]*>([\s\S]*?)<\/h1>/gi;
  let h1Match: RegExpExecArray | null;
  while ((h1Match = h1Re.exec(scan)) !== null) {
    const text = stripTags(h1Match[1]);
    if (text) h1.push(text);
  }

  const images: string[] = [];
  let imagesWithoutAlt = 0;
  for (const tag of collectTags(scan, 'img')) {
    const src = attr(tag, 'src') ?? attr(tag, 'data-src');
    if (!src) continue;
    images.push(src);
    // alt="" 是合法的装饰图写法，只有属性完全缺失才算错。
    if (attr(tag, 'alt') === null) imagesWithoutAlt += 1;
  }

  const links: LinkRef[] = [];
  const seenHref = new Set<string>();
  for (const tag of collectTags(scan, 'a')) {
    const href = attr(tag, 'href');
    if (!href) continue;
    if (/^(#|mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    let resolved: URL;
    try {
      resolved = new URL(href, pageUrl);
    } catch {
      continue;
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
    resolved.hash = '';
    const key = resolved.toString();
    if (seenHref.has(key)) continue;
    seenHref.add(key);
    links.push({ href: key, external: resolved.host !== base.host });
  }

  // 混合内容：https 页面里引用了 http 资源
  const insecureResources: string[] = [];
  if (base.protocol === 'https:') {
    const srcRe = /\s(?:src|href)\s*=\s*["'](http:\/\/[^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = srcRe.exec(scan)) !== null) {
      if (!insecureResources.includes(m[1])) insecureResources.push(m[1]);
    }
  }

  const text = stripTags(scan);
  const wordCount = text ? text.split(/\s+/).length : 0;

  return {
    title,
    metaDescription,
    h1,
    canonical,
    robots,
    lang: attr(scan.match(/<html\b[^>]*>/i)?.[0] ?? '', 'lang'),
    images,
    imagesWithoutAlt,
    links,
    jsonLd,
    hreflang,
    insecureResources,
    wordCount,
    bytes,
  };
}