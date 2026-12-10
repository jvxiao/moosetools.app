/**
 * 生成 Open Graph 分享图（1200×630）。
 *
 * 为什么不用 next/og 的 ImageResponse：它要在运行时按需渲染，中文/自定义字形还得外挂字体文件，
 * 而这些图一年改不了两次。用本地 Edge 无头截图，文字是真的文字，产物是静态 PNG，
 * 交给 CDN 缓存，运行时零成本。
 *
 * 用法：node scripts/build-og.mjs
 * 产物：public/og/*.png
 */
import { execFile } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.join(root, 'public', 'og');
const tmpDir = path.join(root, '.tmp-og');

const EDGE_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/microsoft-edge',
];

const cards = [
  {
    file: 'default',
    kicker: 'site checks · for handover',
    title: 'Find what broke before your client does.',
    sub: 'Free page checks for people who ship sites for other people.',
  },
  {
    file: 'site-audit',
    kicker: 'free · no signup',
    title: 'Ten checks on any URL, in about two seconds.',
    sub: 'A score, and the exact line to change for every finding.',
  },
  {
    file: 'tools',
    kicker: 'the toolkit',
    title: 'One engine, a handful of doors.',
    sub: 'robots, sitemap, redirects, hreflang, structured data, link previews.',
  },
  {
    file: 'pricing',
    kicker: 'pricing',
    title: 'Free until the site is bigger than a page.',
    sub: 'One page is free forever. The whole site on a schedule is $19.',
  },
  {
    file: 'robots',
    kicker: 'free check · robots.txt',
    title: 'robots.txt, read the way a crawler reads it.',
    sub: 'Which paths are blocked, which asset rules break rendering.',
  },
  {
    file: 'sitemap',
    kicker: 'free check · sitemap',
    title: 'What is in the sitemap, and what is already dead.',
    sub: 'Finds the file, parses it, then fetches the first entries.',
  },
  {
    file: 'redirect',
    kicker: 'free check · redirects',
    title: 'Every hop between the URL and the page.',
    sub: 'Status code, destination, and what each hop costs you.',
  },
  {
    file: 'hreflang',
    kicker: 'free check · hreflang',
    title: 'The four bugs that void an hreflang cluster.',
    sub: 'Self-reference, x-default, malformed codes, canonical conflict.',
  },
  {
    file: 'schema',
    kicker: 'free check · structured data',
    title: 'Structured data, judged by what earns a rich result.',
    sub: 'Types found, required fields missing, markup already retired.',
  },
  {
    file: 'og',
    kicker: 'free check · link preview',
    title: 'See the card before your client pastes the link.',
    sub: 'The rendered preview, and the image’s real pixel dimensions.',
  },
];

const antler = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
  stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V9.5"/><path d="M12 13 5.2 8.4"/>
  <path d="M12 13 18.8 8.4"/><path d="M5.2 8.4 3.4 4.6"/><path d="M5.2 8.4 6.4 3.6"/>
  <path d="M18.8 8.4 20.6 4.6"/><path d="M18.8 8.4 17.6 3.6"/></svg>`;

function html({ kicker, title, sub }) {
  const size = title.length > 46 ? 56 : title.length > 34 ? 64 : 72;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:1200px;height:630px;overflow:hidden;background:#08090b;color:#edeef0;
    font-family:"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;
    -webkit-font-smoothing:antialiased}
  .frame{position:relative;width:1200px;height:630px;padding:60px 72px 54px;
    display:flex;flex-direction:column;justify-content:space-between;
    background:
      radial-gradient(880px 520px at 82% -14%, rgba(232,165,75,.16), transparent 62%),
      radial-gradient(720px 460px at 4% 112%, rgba(138,165,126,.12), transparent 60%),
      #08090b}
  .grid{position:absolute;inset:0;opacity:.55;
    background-image:linear-gradient(to right, rgba(255,255,255,.045) 1px, transparent 1px);
    background-size:96px 100%}
  .brand{position:relative;display:flex;align-items:center;gap:12px;font-size:22px;
    font-weight:600;letter-spacing:-.02em}
  .brand svg{width:30px;height:30px;color:#e8a54b}
  .brand i{font-style:normal;color:#94989f;font-weight:500}
  .kicker{position:relative;display:inline-flex;align-items:center;gap:10px;
    font-family:"Cascadia Mono",Consolas,ui-monospace,monospace;font-size:15px;
    letter-spacing:.16em;text-transform:uppercase;color:#e8a54b}
  .kicker::before{content:"";width:34px;height:1px;background:#e8a54b;opacity:.7}
  h1{position:relative;margin-top:22px;max-width:1000px;font-size:${size}px;line-height:1.06;
    letter-spacing:-.035em;font-weight:600}
  .sub{position:relative;margin-top:26px;max-width:860px;font-size:25px;line-height:1.45;color:#94989f}
  .foot{position:relative;display:flex;align-items:center;justify-content:space-between;
    padding-top:22px;border-top:1px solid rgba(255,255,255,.09);
    font-family:"Cascadia Mono",Consolas,ui-monospace,monospace;font-size:16px;color:#6f7379;
    letter-spacing:.04em}
  .foot b{color:#8aa57e;font-weight:500}
</style></head>
<body><div class="frame"><div class="grid"></div>
  <div class="brand">${antler}<span>MooseTools<i>.app</i></span></div>
  <div><span class="kicker">${kicker}</span><h1>${title}</h1><p class="sub">${sub}</p></div>
  <div class="foot"><span>moosetools.app</span><b>free · no signup</b></div>
</div></body></html>`;
}

function findEdge() {
  const found = EDGE_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!found) throw new Error('Edge not found. Edit EDGE_CANDIDATES in scripts/build-og.mjs.');
  return found;
}

function shoot(edge, file, index) {
  return new Promise((resolve, reject) => {
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      `--user-data-dir=${path.join(tmpDir, `profile-${index}`)}`,
      '--virtual-time-budget=1200',
      '--window-size=1200,630',
      `--screenshot=${path.join(outDir, `${file}.png`)}`,
      `file:///${path.join(tmpDir, `${file}.html`).replace(/\\/g, '/')}`,
    ];
    execFile(edge, args, { timeout: 60_000 }, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

/** Organization.logo 要位图，Google 不接受 SVG，所以单独出一张 512 方图 */
const logoHtml = `<!doctype html>
<html><head><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:512px;height:512px;overflow:hidden}
  .tile{width:512px;height:512px;display:grid;place-items:center;
    background:radial-gradient(420px 320px at 30% 10%, rgba(232,165,75,.18), transparent 60%), #08090b}
  svg{width:300px;height:300px;color:#e8a54b}
</style></head>
<body><div class="tile">${antler.replace('<svg', '<svg stroke-width="1.1"')}</div></body></html>`;

function shootLogo(edge) {
  return new Promise((resolve, reject) => {
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      `--user-data-dir=${path.join(tmpDir, 'profile-logo')}`,
      '--virtual-time-budget=1200',
      '--window-size=512,512',
      `--screenshot=${path.join(root, 'public', 'logo-512.png')}`,
      `file:///${path.join(tmpDir, 'logo.html').replace(/\\/g, '/')}`,
    ];
    execFile(edge, args, { timeout: 60_000 }, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

async function main() {
  const edge = findEdge();
  await mkdir(outDir, { recursive: true });
  await mkdir(tmpDir, { recursive: true });

  for (const [index, card] of cards.entries()) {
    await writeFile(path.join(tmpDir, `${card.file}.html`), html(card), 'utf8');
    await shoot(edge, card.file, index);
    console.log(`  ok  public/og/${card.file}.png`);
  }

  await writeFile(path.join(tmpDir, 'logo.html'), logoHtml, 'utf8');
  await shootLogo(edge);
  console.log('  ok  public/logo-512.png');

  await rm(tmpDir, { recursive: true, force: true });
  console.log(`\n${cards.length} cards + 1 logo written`);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});