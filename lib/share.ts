/**
 * 分享用快照：把一次检查的结果压进 URL，不落库。
 *
 * 为什么要压缩：一条 6 条问题的报告 JSON 约 1.4 KB，gzip 后 500 B 左右，
 * base64url 之后整个链接大约 900 字符——能直接贴进微信、Slack、GitHub issue。
 * 不压缩会到 2000 字符以上，部分客户端会截断。
 *
 * 格式：<版本字符><base64url 负载>
 *   '1' = 未压缩
 *   '2' = gzip
 * 解码按首字符分支，两个方向都留着，避免老链接在浏览器不支持 CompressionStream 时打不开。
 */

export type ShareIssue = {
  /** 规则 id，详情页按它匹配 */
  id: string;
  l: string;
  se: 'high' | 'medium' | 'low';
  d: string;
};

export type ShareSnapshot = {
  v: 1;
  /** 最终 URL */
  u: string;
  h: string;
  s: number;
  g: string;
  c: { h: number; m: number; l: number };
  /** 检查日期，YYYY-MM-DD */
  t: string;
  i: ShareIssue[];
};

const MAX_ISSUES = 8;
const MAX_DETAIL = 180;
export const MAX_ENCODED = 4000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

type ResultLike = {
  finalUrl: string;
  host: string;
  score: number;
  grade: string;
  counts: { high: number; medium: number; low: number };
  fetchedAt: string;
  issues: { id: string; label: string; severity: string; detail: string }[];
};

function severity(value: string): ShareIssue['se'] {
  return value === 'high' || value === 'medium' || value === 'low' ? value : 'low';
}

/** 只带走渲染需要的字段：why / fix 是按规则固定的话术，不值得占 URL */
export function snapshotFromResult(result: ResultLike): ShareSnapshot {
  return {
    v: 1,
    u: result.finalUrl,
    h: result.host,
    s: result.score,
    g: result.grade,
    c: { h: result.counts.high, m: result.counts.medium, l: result.counts.low },
    t: result.fetchedAt.slice(0, 10),
    i: result.issues.slice(0, MAX_ISSUES).map((issue) => ({
      id: issue.id,
      l: issue.label,
      se: severity(issue.severity),
      d: issue.detail.length > MAX_DETAIL ? `${issue.detail.slice(0, MAX_DETAIL - 1)}…` : issue.detail,
    })),
  };
}

function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  // 分块，避免 String.fromCharCode 参数过多导致栈溢出
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function b64ToBytes(value: string): Uint8Array {
  const padded = value + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const toUrlSafe = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrlSafe = (value: string) => value.replace(/-/g, '+').replace(/_/g, '/');

/** 复制到独立的 ArrayBuffer：TS 的 BlobPart 不接受可能来自 SharedArrayBuffer 的视图 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return copy.buffer;
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([toArrayBuffer(bytes)]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([toArrayBuffer(bytes)])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function encodeSnapshot(snapshot: ShareSnapshot): Promise<string> {
  const raw = encoder.encode(JSON.stringify(snapshot));
  if (typeof CompressionStream === 'function') {
    try {
      return `2${toUrlSafe(bytesToB64(await gzip(raw)))}`;
    } catch {
      // 落到未压缩分支
    }
  }
  return `1${toUrlSafe(bytesToB64(raw))}`;
}

export function isSnapshot(value: unknown): value is ShareSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snap = value as Partial<ShareSnapshot>;
  return (
    snap.v === 1 &&
    typeof snap.u === 'string' &&
    typeof snap.h === 'string' &&
    typeof snap.s === 'number' &&
    typeof snap.g === 'string' &&
    typeof snap.t === 'string' &&
    Array.isArray(snap.i) &&
    !!snap.c &&
    typeof snap.c.h === 'number'
  );
}

export async function decodeSnapshot(value: string): Promise<ShareSnapshot | null> {
  if (!value || value.length > MAX_ENCODED) return null;
  const kind = value[0];
  if (kind !== '1' && kind !== '2') return null;

  let bytes: Uint8Array;
  try {
    bytes = b64ToBytes(fromUrlSafe(value.slice(1)));
  } catch {
    return null;
  }

  if (kind === '2') {
    if (typeof DecompressionStream !== 'function') return null;
    try {
      bytes = await gunzip(bytes);
    } catch {
      return null;
    }
  }

  try {
    const parsed: unknown = JSON.parse(decoder.decode(bytes));
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}