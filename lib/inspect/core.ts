export const KINDS = ['robots', 'sitemap', 'redirect', 'hreflang', 'schema', 'og'] as const;
export type Kind = (typeof KINDS)[number];

export type Level = 'good' | 'warn' | 'fail';

export type Finding = {
  level: Level;
  label: string;
  detail: string;
};

export type Fact = { label: string; value: string; mono?: boolean };

export type Step = { n: string; url: string; status: string; note?: string };

export type OgCard = {
  title: string;
  description: string;
  image: string | null;
  site: string;
  url: string;
};

/** 六个检查器共用同一个返回形状，前端只需要一套渲染逻辑 */
export type Inspection = {
  kind: Kind;
  target: string;
  headline: string;
  headlineLabel: string;
  state: Level;
  findings: Finding[];
  facts: Fact[];
  steps?: Step[];
  sample?: Step[];
  card?: OgCard;
};

export const UA = 'Mozilla/5.0 (compatible; MooseCheck/0.1; +https://moosetools.app/)';

const MAX_BYTES = 5_000_000;

export class InspectError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function finding(level: Level, label: string, detail: string): Finding {
  return { level, label, detail };
}

/** 任何一条 fail 就整体 fail，否则有 warn 就是 warn */
export function stateOf(findings: Finding[]): Level {
  if (findings.some((f) => f.level === 'fail')) return 'fail';
  if (findings.some((f) => f.level === 'warn')) return 'warn';
  return 'good';
}

export type Fetched = {
  status: number;
  contentType: string;
  body: string;
  finalUrl: string;
  ms: number;
  bytes: number;
};

export async function fetchText(url: string, timeout = 9000, attempt = 0): Promise<Fetched> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent': UA,
        accept: 'text/html,application/xhtml+xml,application/xml,text/plain,*/*',
        'accept-language': 'en-US,en;q=0.9',
      },
    });

    const declared = Number(res.headers.get('content-length') ?? '0');
    if (declared > MAX_BYTES) {
      throw new InspectError('too-large', 'That file is larger than 5 MB.', 413);
    }

    const body = await res.text();
    return {
      status: res.status,
      contentType: res.headers.get('content-type') ?? '',
      body: body.length > MAX_BYTES ? body.slice(0, MAX_BYTES) : body,
      finalUrl: res.url || url,
      ms: Date.now() - started,
      bytes: body.length,
    };
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      // 超时也重试一次：本机代理和部分源站会偶发握手卡死，一次重试能换回一次成功。
      if (attempt < 1) {
        return fetchText(url, Math.min(timeout, 7000), attempt + 1);
      }
      throw new InspectError('timeout', 'The site did not respond in time.', 504);
    }
    if (error instanceof InspectError) throw error;
    // 一次重试：区分「偶发的 TLS 断连」和「站点真的挂了」。第二次失败才报 fetch-failed。
    if (attempt < 1) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return fetchText(url, timeout, attempt + 1);
    }
    throw new InspectError(
      'fetch-failed',
      'Could not reach that URL. It may be offline or blocking automated requests.',
      502
    );
  } finally {
    clearTimeout(timer);
  }
}

export function originOf(url: string): string {
  const parsed = new URL(url);
  return `${parsed.protocol}//${parsed.host}`;
}

/** 只要域名那一层，用户的路径不该带着走 */
export function normalizeTarget(input: string): string {
  const raw = input.trim();
  if (!raw) throw new InspectError('invalid-url', 'Enter a URL first.');
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    throw new InspectError('invalid-url', 'That is not a parseable URL.');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new InspectError('invalid-url', 'Only http and https URLs can be checked.');
  }
  const host = url.hostname.toLowerCase();
  if (!host.includes('.') || /(^|\.)(localhost|local|internal|localdomain)$/.test(host)) {
    throw new InspectError('invalid-target', 'Private hostnames cannot be checked.');
  }
  if (/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      throw new InspectError('invalid-target', 'Private IP addresses cannot be checked.');
    }
  }
  url.hash = '';
  return url.toString();
}