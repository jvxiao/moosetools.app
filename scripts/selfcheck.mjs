/**
 * 手动跑一次线上自查，不用等每月那一封。
 *
 * 用法：npm run selfcheck
 * 密钥从 .env 的 CRON_SECRET 读，不落命令行参数——参数会进 shell 历史。
 */
import { readFileSync } from 'node:fs';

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

const res = await fetch(`${TARGET}/api/selfcheck`, {
  headers: { authorization: `Bearer ${secret}` },
});
const body = await res.json().catch(() => null);

if (!body) {
  console.error(`HTTP ${res.status}，返回不是 JSON。`);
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