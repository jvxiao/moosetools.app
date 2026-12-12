-- moosetools · 邮箱收集
--
-- 约定：本项目所有表一律 moose_ 前缀，方便将来在同一个 Supabase 项目里
-- 再放付费层的表（moose_accounts、moose_crawls…）而不撞名。
--
-- 用法：Supabase → SQL Editor → 整段粘贴执行。可重复执行，不会报错。

create table if not exists public.moose_subscribers (
  id uuid primary key default gen_random_uuid(),

  -- 写入前在应用层已转小写；这条 check 是防止以后有人绕过应用直连写脏数据，
  -- 因为下面的唯一约束是按列比较的，大小写不一致会绕过查重。
  email text not null check (email = lower(email)),

  context text,
  checked_url text,
  source text not null default 'moosetools.app',

  -- IP 加盐后的 sha256 前 32 位；没有配 salt 时写 null，不存原始 IP。
  ip_hash text,

  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,

  constraint moose_subscribers_email_key unique (email)
);

create index if not exists moose_subscribers_created_at_idx
  on public.moose_subscribers (created_at desc);

-- 只有服务端（service role）碰这张表。RLS 开着且不给任何策略，
-- 等于 anon / authenticated 一律拒绝；service role 绕过 RLS。
alter table public.moose_subscribers enable row level security;
revoke all on public.moose_subscribers from anon, authenticated;

comment on table public.moose_subscribers is
  'Email capture for moosetools.app. Written only by /api/subscribe via the service role key.';

-- 常用查询：
--   本周新增：select count(*) from moose_subscribers where created_at > now() - interval '7 days';
--   按来源：  select context, count(*) from moose_subscribers group by 1 order by 2 desc;
--   导出：    Supabase → Table editor → Export as CSV