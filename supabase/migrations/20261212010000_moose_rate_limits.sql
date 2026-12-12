-- 跨实例限流。
--
-- 进程内的 Map 只能拦住同一台实例上的脚本：Vercel 上每个并发请求可能落在不同
-- 实例里，30 次/小时的承诺在那边等于没有。这里把计数放进 Postgres，用一个
-- 原子 upsert 保证并发下也不超发，代价是一次 PostgREST 往返（~50ms），
-- 相比一次检查要抓十来个外部页面，可以忽略。
--
-- 计数只在服务端用，anon/authenticated 一律不给权限。

create table if not exists moose_rate_limits (
  bucket       text        primary key,
  window_start timestamptz not null default now(),
  hits         integer     not null default 0
);

comment on table moose_rate_limits is
  'Fixed-window counters for API rate limiting. Rows are pruned by moose_rate_hit().';

alter table moose_rate_limits enable row level security;
revoke all on moose_rate_limits from anon, authenticated;

-- 命中一次计数并回答「还能不能来」。
-- 固定窗口：窗口过期就重置为 1，否则 +1；返回值里的 retry_after 是到本次窗口结束的秒数。
create or replace function moose_rate_hit(
  p_bucket         text,
  p_window_seconds integer,
  p_limit          integer
)
returns table (allowed boolean, remaining integer, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now   timestamptz := now();
  v_start timestamptz;
  v_hits  integer;
  v_reset timestamptz;
  v_done  boolean;
begin
  insert into moose_rate_limits as rl (bucket, window_start, hits)
  values (p_bucket, v_now, 1)
  on conflict (bucket) do update
     set hits = case
                  when rl.window_start <= v_now - make_interval(secs => p_window_seconds)
                  then 1
                  else rl.hits + 1
                end,
         window_start = case
                  when rl.window_start <= v_now - make_interval(secs => p_window_seconds)
                  then v_now
                  else rl.window_start
                end
  returning rl.window_start, rl.hits into v_start, v_hits;

  v_reset := v_start + make_interval(secs => p_window_seconds);

  -- 顺手修剪过期计数。1% 概率触发就够，不值得为它单开一个 cron。
  if random() < 0.01 then
    delete from moose_rate_limits where window_start < v_now - interval '2 hours';
  end if;

  v_done := v_hits > p_limit;

  if v_done then
    return query
      select false,
             0,
             greatest(1, ceil(extract(epoch from (v_reset - v_now)))::integer);
  else
    return query select true, greatest(0, p_limit - v_hits), 0;
  end if;
end;
$$;

revoke all on function moose_rate_hit(text, integer, integer) from public;
grant execute on function moose_rate_hit(text, integer, integer) to service_role;