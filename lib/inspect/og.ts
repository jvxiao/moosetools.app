import { attr } from '../html';
import {
  fetchText,
  finding,
  stateOf,
  UA,
  type Fact,
  type Finding,
  type Inspection,
  type OgCard,
} from './core';

export function extractOg(html: string): Record<string, string> {
  const tags: Record<string, string> = {};
  const metas = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metas) {
    const key = (attr(tag, 'property') ?? attr(tag, 'name') ?? '').toLowerCase();
    if (!key) continue;
    if (!key.startsWith('og:') && !key.startsWith('twitter:')) continue;
    const content = attr(tag, 'content');
    if (content === null || content === '') continue;
    if (!(key in tags)) tags[key] = content;
  }
  return tags;
}

export type ImageInfo = { width: number; height: number; bytes: number; type: string };

/** 只认足够判断尺寸的头部字节，不做完整解码 */
export function imageSize(bytes: Uint8Array): { width: number; height: number; type: string } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const is = (offset: number, ...sig: number[]) => sig.every((byte, i) => bytes[offset + i] === byte);

  // PNG
  if (is(0, 0x89, 0x50, 0x4e, 0x47) && bytes.length >= 24) {
    return { width: view.getUint32(16), height: view.getUint32(20), type: 'PNG' };
  }

  // GIF
  if (is(0, 0x47, 0x49, 0x46) && bytes.length >= 10) {
    return { width: view.getUint16(6, true), height: view.getUint16(8, true), type: 'GIF' };
  }

  // JPEG：扫 SOF0..SOF3 / SOF5..SOF15
  if (is(0, 0xff, 0xd8)) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = bytes[offset + 1];
      const length = view.getUint16(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return {
          width: view.getUint16(offset + 7),
          height: view.getUint16(offset + 5),
          type: 'JPEG',
        };
      }
      offset += 2 + length;
    }
    return null;
  }

  // WEBP
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50) && bytes.length >= 30) {
    if (is(12, 0x56, 0x50, 0x38, 0x58)) {
      const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width: w, height: h, type: 'WEBP' };
    }
    if (is(12, 0x56, 0x50, 0x38, 0x4c) && bytes.length >= 25) {
      const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
        type: 'WEBP',
      };
    }
  }

  return null;
}

export type OgContext = {
  pageUrl: string;
  canonical: string | null;
  image: ImageInfo | null;
  imageUrl: string | null;
};

export function analyseOg(tags: Record<string, string>, context: OgContext): Finding[] {
  const findings: Finding[] = [];
  const get = (key: string) => tags[key] ?? null;

  const title = get('og:title');
  const description = get('og:description');
  const image = get('og:image');
  const siteName = get('og:site_name');
  const ogUrl = get('og:url');
  const type = get('og:type');

  if (!title) {
    findings.push(
      finding(
        'warn',
        'No og:title',
        'Slack, iMessage, WhatsApp and LinkedIn fall back to the <title> tag, which often carries your SEO suffix — "Pricing — MooseTools".'
      )
    );
  } else if (title.length > 70) {
    findings.push(
      finding('warn', `og:title is ${title.length} characters`, 'Most previews truncate near 70.')
    );
  }

  if (!description) {
    findings.push(
      finding(
        'warn',
        'No og:description',
        'The preview falls back to the page’s first lines of body text, which is rarely the sentence you would choose.'
      )
    );
  } else if (description.length > 200) {
    findings.push(
      finding('warn', `og:description is ${description.length} characters`, 'LinkedIn shows about 200 before cutting.')
    );
  }

  if (!image) {
    findings.push(
      finding(
        'warn',
        'No og:image',
        'Without an image the link renders as grey text. This is the one tag that decides whether anyone clicks.'
      )
    );
  } else {
    let resolved: URL | null = null;
    try {
      resolved = new URL(image, context.pageUrl);
    } catch {
      resolved = null;
    }

    if (!resolved) {
      findings.push(finding('fail', 'og:image is not a usable URL', image));
    } else if (!/^https?:/i.test(image)) {
      findings.push(
        finding(
          'fail',
          'og:image is a relative path',
          `${image} — Open Graph requires an absolute URL. Several scrapers refuse to resolve it and show no image at all.`
        )
      );
    } else {
      if (context.image) {
        const { width, height, bytes, type: format } = context.image;
        const belowFloor = width < 200 || height < 200;
        const belowRecommended = width < 1200 || height < 630;
        if (belowFloor) {
          findings.push(
            finding('fail', `og:image is only ${width}×${height}`, 'Below 200×200 most platforms drop the image entirely.')
          );
        } else if (belowRecommended) {
          findings.push(
            finding(
              'warn',
              `og:image is ${width}×${height}`,
              'Works, but the large-card layout wants at least 1200×630. Smaller images get letterboxed or cropped.'
            )
          );
        } else {
          findings.push(finding('good', `og:image is ${width}×${height} ${format}`, `${Math.round(bytes / 1024)} KB.`));
        }

        const ratio = width / height;
        if (ratio > 2.2 || ratio < 1.4) {
          findings.push(
            finding('warn', `Aspect ratio ${ratio.toFixed(2)}:1 is unusual`, '1.91:1 is the shape every platform is designed around.')
          );
        }

        if (bytes > 5_000_000) {
          findings.push(
            finding('warn', `og:image is ${(bytes / 1024 / 1024).toFixed(1)} MB`, 'Some scrapers give up past 5 MB or 8 seconds.')
          );
        }
      } else {
        findings.push(
          finding(
            'warn',
            'og:image did not load',
            `${image} did not return a readable image. Check for hotlink protection or a redirect to an HTML page.`
          )
        );
      }
    }
  }

  if (!siteName) {
    findings.push(finding('warn', 'No og:site_name', 'Previews show the bare domain instead of your product name.'));
  }

  if (!type) {
    findings.push(finding('warn', 'No og:type', 'Use website for pages, article for posts.'));
  }

  const twitterCard = get('twitter:card');
  if (!twitterCard) {
    findings.push(
      finding('warn', 'No twitter:card', 'X falls back to a small summary card even when og:image is perfect.')
    );
  } else if (twitterCard === 'summary_large_image' && !get('twitter:image') && !image) {
    findings.push(
      finding('fail', 'twitter:card asks for a large image that does not exist', 'Add twitter:image or an og:image.')
    );
  }

  if (ogUrl) {
    const norm = (value: string) => {
      try {
        const parsed = new URL(value);
        parsed.hash = '';
        return parsed.toString().replace(/\/+$/, '');
      } catch {
        return value;
      }
    };
    if (norm(ogUrl) !== norm(context.pageUrl)) {
      findings.push(
        finding(
          'warn',
          'og:url does not match the page URL',
          `${ogUrl} vs ${context.pageUrl}. Shares will credit the wrong URL, and duplicates split engagement.`
        )
      );
    }
  } else {
    findings.push(finding('warn', 'No og:url', 'Without it the scraper uses whatever URL was pasted, including tracking parameters.'));
  }

  if (findings.length === 0) {
    findings.push(finding('good', 'Preview tags are complete', 'Every field a scraper looks for is present and sane.'));
  }

  return findings;
}

async function loadImage(url: string): Promise<ImageInfo | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': UA, accept: 'image/*' },
    });
    if (!res.ok) return null;
    const buffer = new Uint8Array(await res.arrayBuffer());
    const size = imageSize(buffer);
    if (!size) return null;
    return { ...size, bytes: buffer.byteLength };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function runOg(input: string): Promise<Inspection> {
  const fetched = await fetchText(input);

  if (fetched.status >= 400) {
    return {
      kind: 'og',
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

  const html = fetched.body;
  const tags = extractOg(html);
  const canonicalTag = html.match(/<link\b[^>]*rel\s*=\s*["']?canonical["']?[^>]*>/i)?.[0] ?? '';
  const canonical = attr(canonicalTag, 'href');

  const rawImage = tags['og:image'] ?? tags['twitter:image'] ?? null;
  let imageUrl: string | null = null;
  if (rawImage) {
    try {
      imageUrl = new URL(rawImage, fetched.finalUrl).toString();
    } catch {
      imageUrl = null;
    }
  }

  const image = imageUrl && /^https?:/i.test(imageUrl) ? await loadImage(imageUrl) : null;

  const findings = analyseOg(tags, {
    pageUrl: fetched.finalUrl,
    canonical: canonical ?? null,
    image,
    imageUrl,
  });

  const present = Object.keys(tags).length;
  const card: OgCard = {
    title: tags['og:title'] ?? html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? 'No title',
    description: tags['og:description'] ?? '',
    image: imageUrl,
    site: tags['og:site_name'] ?? new URL(fetched.finalUrl).host,
    url: tags['og:url'] ?? fetched.finalUrl,
  };

  const facts: Fact[] = [
    { label: 'og / twitter tags', value: String(present) },
    { label: 'Image', value: image ? `${image.width}×${image.height} ${image.type}` : 'none readable', mono: true },
    { label: 'twitter:card', value: tags['twitter:card'] ?? 'not set', mono: true },
  ];

  return {
    kind: 'og',
    target: fetched.finalUrl,
    headline: String(present),
    headlineLabel: 'preview tags',
    state: stateOf(findings),
    findings,
    facts,
    card,
  };
}