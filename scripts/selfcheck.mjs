/**
 * 手动跑一次线上自查，不用等每月那一封。
 *
 * 用法：npm run selfcheck
 * 密钥从 .env 的 CRON_SECRET 读，不落命令行参数——参数会进 shell 历史。
 */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const TARGET = process.env.SELFCHECK_TARGET ?? 'https://moosetools.app';

function fromEnvFile(key) {
  if (process.env[key]) return process.env[key].trim();
  try {
    const text = readFileSync(new URL('../.env', import.meta.url), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (match && match[1] === key) return match[2].trim().replace(/^["']|["']$/g, '');
    }
  } catch {
    /* 没有 .env 就走下面的报错 */
  }
  return '';
}

const secret = fromEnvFile('CRON_SECRET');
if (!secret) {
  console.error('缺少 CRON_SECRET。在 .env 里加一行，值要和 Vercel 环境变量里的一致。');
  process.exit(1);
}

// 这台机器上 Node 的 fetch（undici）连外站经常 ECONNRESET，curl 却能通，
// 所以先试 fetch，失败就退回 curl。宁可多一层兜底，也不要让「自查工具本身连不上」
// 变成又一个要靠人记的例外。
const url = `${TARGET}/api/selfcheck`;

async function viaFetch() {
  const res = await fetch(url, { headers: { authorization: `Bearer ${secret}` } });
  return { status: res.status, text: await res.text() };
}

function viaCurl() {
  // 密钥走 stdin 的 --config，不放进命令行参数：参数会留在进程列表和 shell 历史里。
  // 这台机器的 curl 也会间歇性报 SSL error 35，所以要重试——一次失败不代表服务器有问题。
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const args = ['-s', '--retry', '2', '-m', '120', '--config', '-', '-w', '\n%{http_code}', url];
    const out = spawnSync(process.platform === 'win32' ? 'curl.exe' : 'curl', args, {
      input: `header = "authorization: Bearer ${secret}"\n`,
      encoding: 'utf8',
      timeout: 200000,
    });
    if (!out.error && typeof out.stdout === 'string' && out.stdout.includes('\n')) {
      const cut = out.stdout.lastIndexOf('\n');
      const status = Number(out.stdout.slice(cut + 1).trim());
      if (status > 0) return { status, text: out.stdout.slice(0, cut) };
    }
  }
  return null;
}

let res = null;
for (let attempt = 0; attempt < 3 && !res; attempt += 1) {
  try {
    res = await viaFetch();
  } catch (error) {
    console.error(`第 ${attempt + 1} 次 fetch 失败：${error.cause?.code ?? error.message}`);
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
}

if (!res) {
  console.error('fetch 三次都不通，改用 curl 再试一次。');
  res = viaCurl();
}

if (!res) {
  console.error('curl 也连不上。检查本机网络，或者直接在浏览器打开 ' + url + ' 看返回。');
  process.exit(1);
}

let body = null;
try {
  body = JSON.parse(res.text);
} catch {
  body = null;
}

if (!body) {
  console.error(`HTTP ${res.status}，返回不是 JSON。`);
  process.exit(1);
}

if (body.code === 'unauthorized') {
  console.error('HTTP 401：本地的 CRON_SECRET 和 Vercel 上那串不一致。');
  console.error('把 Vercel → Settings → Environment Variables 里的值原样抄进 .env，别自己另编一串。');
  process.exit(1);
}

if (body.code === 'not-configured') {
  console.error('HTTP 503：Vercel 上还没有 CRON_SECRET，所以这个接口是关着的。');
  console.error('加一个随机字符串，Redeploy，再把同一个值写进 .env。');
  process.exit(1);
}

console.log(`状态：HTTP ${res.status}`);
console.log(`sitemap 条数：${body.sitemapUrls ?? '—'}`);
console.log(`样本：${body.scanned ?? '—'} 页，均分 ${body.average ?? '—'}（${body.grade ?? '—'}）`);
console.log(`死链：${body.deadLinks ?? '—'}，坏页：${body.brokenPages ?? '—'}`);

if (body.problems?.length) {
  console.log('\n问题：');
  for (const line of body.problems) console.log(`- ${line}`);
  console.log(`\n邮件：${body.mailed ? '已发出' : `未发（${body.mailError ?? 'unknown'}）`}`);
} else if (body.ok) {
  console.log('\n没有发现问题，所以没有发信。');
} else {
  console.log(`\n${body.error ?? '未知错误'}${body.code ? `（${body.code}）` : ''}`);
}