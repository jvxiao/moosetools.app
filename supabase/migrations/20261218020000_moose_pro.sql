-- moosetools · Pro 站点与爬取历史
--
-- 付费层数据模型：站点（moose_sites）→ 每次爬取（moose_crawls）→
-- 每页结果（moose_crawl_pages）。diff 在读取时对比两次爬取，不单独建表。
--
-- 约定：表名 moose_ 前缀；RLS 开着不给策略，只有 service role 读写。
--
-- 用法：Supabase → SQL Editor → 整段粘贴执行。可重复执行，不会报错。

create table if not exists public.moose_sites (
  id uuid primary key default gen_random_uuid(),

  user_email text not null check (user_email = lower(user_email)),
  host text not null,
  url text not null,

  -- 添加时快照的计划档位：free / solo / agency。额度按这个字段判。
  plan text not null default 'free',
  -- weekly（Solo）/ daily（Agency）
  schedule text not null default 'weekly',

  last_crawled_at timestamptz,
  created_at timestamptz not null default now(),

  constraint moose_sites_email_host_key unique (user_email, host)
);

create index if not exists moose_sites_email_idx
  on public.moose_sites (user_email);

create table if not exists public.moose_crawls (
  id uuid primary key default gen_random_uuid(),

  user_email text not null check (user_email = lower(user_email)),
  site_id uuid references public.moose_sites(id) on delete cascade,
  host text not null,

  started_at timestamptz not null default now(),
  finished_at timestamptz,
  -- running / done / failed
  status text not null default 'running',

  page_count integer not null default 0,
  average_score integer,
  grade text,
  -- 汇总：high/medium/low 计数、常见问题标签、发现入口
  summary jsonb,
  -- manual / cron
  trigger text not null default 'manual'
);

create index if not exists moose_crawls_email_started_idx
  on public.moose_crawls (user_email, started_at desc);
create index if not exists moose_crawls_site_idx
  on public.moose_crawls (site_id);

create table if not exists public.moose_crawl_pages (
  id uuid primary key default gen_random_uuid(),
  crawl_id uuid not null references public.moose_crawls(id) on delete cascade,

  url text not null,
  status integer,
  score integer,
  grade text,
  issues_count integer not null default 0,
  high integer not null default 0,
  medium integer not null default 0,
  low integer not null default 0,

  -- 紧凑问题清单：{ id, label, severity, detail }。diff 用 id 做匹配键。
  issues jsonb,
  -- 最严重的三条标签，列表页直接展示
  worst jsonb,
  ms integer,
  error text
);

create index if not exists moose_crawl_pages_crawl_idx
  on public.moose_crawl_pages (crawl_id);

alter table public.moose_sites enable row level security;
alter table public.moose_crawls enable row level security;
alter table public.moose_crawl_pages enable row level security;

revoke all on public.moose_sites from anon, authenticated;
revoke all on public.moose_crawls from anon, authenticated;
revoke all on public.moose_crawl_pages from anon, authenticated;

comment on table public.moose_sites is
  'Sites watched by paid accounts. Written and read only through the service role key.';
comment on table public.moose_crawls is
  'One crawl batch per site run. Written and read only through the service role key.';
comment on table public.moose_crawl_pages is
  'Per-page results inside a crawl batch. Written and read only through the service role key.';

-- 常用查询：
--   某站点最近两次爬取：select * from moose_crawls
--     where site_id = $1 order by started_at desc limit 2;
--   某账户的站点与最近爬取：select s.*, c.average_score, c.grade, c.started_at
--     from moose_sites s left join lateral (
--       select average_score, grade, started_at from moose_crawls
--       where site_id = s.id order by started_at desc limit 1
--     ) c on true where s.user_email = $1;
