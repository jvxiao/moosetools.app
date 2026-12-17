-- moosetools · 短链分享快照
--
-- /r/?d=<gzip+base64> 长链在报告问题较多时可能超过 1000 字符，
-- 贴进微信 / Slack / 邮件容易被截断。短链把快照存进这张表，
-- 只暴露 /r/<8位id>。长链继续保留，作为数据库不可用时的降级路径。
--
-- 用法：Supabase → SQL Editor → 整段粘贴执行。可重复执行，不会报错。

create table if not exists public.moose_shares (
  -- 8 位 base62，应用层生成；主键冲突时应用会换 id 重试。
  id text primary key,

  -- 完整报告快照（结构见 lib/share.ts 的 ShareSnapshot）。
  -- jsonb 而不是 text：将来想按 host / 分数做统计时可以直接查。
  payload jsonb not null,

  created_at timestamptz not null default now()
);

create index if not exists moose_shares_created_at_idx
  on public.moose_shares (created_at desc);

-- 只有服务端（service role）读写。RLS 开着且不给任何策略，
-- anon / authenticated 一律拒绝；service role 绕过 RLS。
alter table public.moose_shares enable row level security;
revoke all on public.moose_shares from anon, authenticated;

comment on table public.moose_shares is
  'Shared report snapshots for /r/<id>. Written and read only by /api/share and /r/[id] via the service role key.';

-- 常用查询：
--   最近分享：select id, payload->>'h' as host, payload->>'s' as score, created_at
--             from moose_shares order by created_at desc limit 20;
--   按域名统计：select payload->>'h' as host, count(*) from moose_shares
--               group by 1 order by 2 desc limit 20;
--
-- 清理（可选，快照不绑定邮箱、没有保留期限承诺）：
--   delete from moose_shares where created_at < now() - interval '180 days';
