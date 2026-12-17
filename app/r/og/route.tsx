import { ImageResponse } from 'next/og';
import { decodeSnapshot } from '@/lib/share';
import { getShare } from '@/lib/shares';

/**
 * 分享链接的预览卡。1200×630，Slack / X / iMessage 都按这个比例裁。
 *
 * 报告本身全在 ?d= 里，所以这张图不需要读库：同一个链接永远画出同一张卡，
 * 可以直接 immutable 缓存。链接坏了就退回站点的默认分享图，不让聊天窗口里出现一张空白图。
 *
 * 三条 Satori 的规矩，踩过一次就不想再踩：
 *   1. 只认 flex，没有 grid；
 *   2. 每个 div 都显式写 display —— 只要它下面挂了不止一个节点，缺了就直接 500；
 *   3. 文本要拼成一个字符串，"Checked " + 变量 会让它数成两个子节点。
 *
 * 跑在 nodejs 而不是 edge：解码那条链路走 Blob().stream()，edge 运行时里没有这个方法，
 * 图会静默退成默认卡。ImageResponse 两个运行时都支持，用 node 少一类坑。
 */
export const runtime = 'nodejs';

const W = 1200;
const H = 630;

const GRADE_COLOR: Record<string, string> = {
  Good: '#8aa57e',
  'Needs work': '#e8a54b',
  Risky: '#e8705f',
  Broken: '#e8705f',
};

function dial(score: number, grade: string) {
  const color = GRADE_COLOR[grade] ?? '#94989f';
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        width: 260,
        height: 260,
        borderRadius: 130,
        border: `2px solid ${color}66`,
        background: '#191d22',
      }}
    >
      <div style={{ display: 'flex', fontSize: 104, fontWeight: 700, lineHeight: 1, color }}>
        {String(score)}
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 10,
          fontSize: 20,
          letterSpacing: 4,
          textTransform: 'uppercase',
          color,
        }}
      >
        {grade}
      </div>
    </div>
  );
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const encoded = params.get('d') ?? '';
  const id = params.get('id') ?? '';

  // 长链 ?d= 优先（旧链接、离线分享）；短链 ?id= 走数据库
  let snapshot = encoded ? await decodeSnapshot(encoded) : null;
  if (!snapshot && id) snapshot = await getShare(id);

  if (!snapshot) {
    return new Response(null, { status: 302, headers: { location: '/og/default.png' } });
  }

  const host = snapshot.h.length > 42 ? `${snapshot.h.slice(0, 41)}…` : snapshot.h;
  const url = snapshot.u.length > 64 ? `${snapshot.u.slice(0, 63)}…` : snapshot.u;
  const counts =
    snapshot.i.length === 0
      ? 'Nothing to fix — every check passed'
      : `${snapshot.c.h} high · ${snapshot.c.m} medium · ${snapshot.c.l} low`;

  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: W,
          height: H,
          padding: 64,
          background: '#08090b',
          color: '#edeef0',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                width: 12,
                height: 12,
                borderRadius: 6,
                background: '#e8a54b',
                marginRight: 12,
              }}
            />
            <div style={{ display: 'flex', fontSize: 26, fontWeight: 600 }}>MooseTools</div>
            <div style={{ display: 'flex', fontSize: 26, color: '#6b7078' }}>.app</div>
          </div>
          <div style={{ display: 'flex', fontSize: 20, letterSpacing: 3, color: '#94989f' }}>
            SHARED CHECK
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flex: 1,
            marginTop: 24,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              marginRight: 48,
            }}
          >
            <div
              style={{
                display: 'flex',
                fontSize: 72,
                fontWeight: 700,
                lineHeight: 1.1,
                letterSpacing: -1,
              }}
            >
              {host}
            </div>
            <div style={{ display: 'flex', marginTop: 14, fontSize: 24, color: '#94989f' }}>
              {url}
            </div>
            <div style={{ display: 'flex', marginTop: 28, fontSize: 28, color: '#edeef0' }}>
              {counts}
            </div>
            <div style={{ display: 'flex', marginTop: 10, fontSize: 22, color: '#6b7078' }}>
              {`Checked ${snapshot.t} · single page`}
            </div>
          </div>
          {dial(snapshot.s, snapshot.g)}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #ffffff14',
            paddingTop: 24,
            fontSize: 22,
            color: '#94989f',
          }}
        >
          <div style={{ display: 'flex' }}>Free page check · no signup</div>
          <div style={{ display: 'flex', color: '#e8a54b' }}>moosetools.app</div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      headers: { 'cache-control': 'public, max-age=31536000, immutable' },
    }
  );
}