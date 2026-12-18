-- moosetools · 用户账户
--
-- 账户体系：邮箱 + 密码登录，密码只存 scrypt 哈希（lib/password.ts）。
-- 会话是签名 HttpOnly cookie（见 lib/auth.ts），这张表只存账户事实本身。
--
-- 约定：表名 moose_ 前缀；RLS 开着不给策略，只有 service role 读写。
--
-- 用法：Supabase → SQL Editor → 整段粘贴执行。可重复执行，不会报错。

create table if not exists public.moose_users (
  id uuid primary key default gen_random_uuid(),

  -- 写入前应用层已转小写；check 防止绕过应用直连写大小写不一致的脏数据。
  email text not null check (email = lower(email)),
  constraint moose_users_email_key unique (email),

  -- 注册即送 25 积分（产品口径，见 changelog）。这一轮只记账，
  -- 检查流程尚未扣费；spend 接口在 lib/users.ts 预留。
  credits integer not null default 25 check (credits >= 0),

  plan text not null default 'free',

  -- scrypt 哈希（lib/password.ts），只存哈希不存明文；未设密码的老行此列为空。
  password_hash text,

  email_confirmed_at timestamptz,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

-- 已经在旧版表结构上建过库的环境，补列（可重复执行）。
alter table public.moose_users
  add column if not exists password_hash text;

create index if not exists moose_users_created_at_idx
  on public.moose_users (created_at desc);

alter table public.moose_users enable row level security;
revoke all on public.moose_users from anon, authenticated;

comment on table public.moose_users is
  'Accounts for moosetools.app. Email + password login; read/written only through the service role key.';

-- 常用查询：
--   新注册：select email, credits, created_at from moose_users order by created_at desc limit 20;
--   积分余额：select email, credits, plan from moose_users order by credits desc limit 20;
