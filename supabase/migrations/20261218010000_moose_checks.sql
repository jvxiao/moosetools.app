-- moosetools · 登录用户的检查历史
--
-- dashboard 用来回看已登录账户跑过的页面检查。只存元数据（URL、host、
-- 得分、等级、问题数、HTTP 状态、时间），不存整份报告快照；快照由
-- moose_shares 在用户点「复制链接」时按需保存。
--
-- 约定：表名 moose_ 前缀；RLS 开着不给策略，只有 service role 读写。
--
-- 用法：Supabase → SQL Editor → 整段粘贴执行。可重复执行，不会报错。

create table if not exists public.moose_checks (
  id uuid primary key default gen_random_uuid(),

  -- 写入前应用层已转小写；check 防止绕过应用直连写大小写不一致的脏数据。
  user_email text not null check (user_email = lower(user_email)),

  url text not null,
  host text,
  score integer,
  grade text,
  issues_count integer not null default 0,
  status integer,

  -- 关联的短链 id（moose_shares.id）；用户尚未分享时为空。
  share_id text,

  created_at timestamptz not null default now()
);

create index if not exists moose_checks_user_created_idx
  on public.moose_checks (user_email, created_at desc);

-- 已经在旧版表结构上建过库的环境，补列（可重复执行）。
alter table public.moose_checks
  add column if not exists share_id text;

alter table public.moose_checks enable row level security;
revoke all on public.moose_checks from anon, authenticated;

comment on table public.moose_checks is
  'Per-account page-check history for the dashboard. Written and read only through the service role key.';

-- 常用查询：
--   某账户最近检查：select host, score, grade, issues_count, created_at
--                   from moose_checks where user_email = 'x@y.com'
--                   order by created_at desc limit 20;
