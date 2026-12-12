-- 收紧 moose_rate_hit 的执行权限。
--
-- 第一条 migration 里 revoke all ... from public 不够：Supabase 在 public schema 上设了
-- default privileges，新建的函数会被自动 grant 给 anon 和 authenticated。结果就是拿着
-- 前端的 publishable key 也能直接调这个函数——虽然读不到表，但可以自己造 bucket 名，
-- 把 moose_rate_limits 撑成一张无意义的大表，也能伪造计数把某个 IP 的额度刷满。
--
-- 实测：加这一句之前 anon 调 RPC 返回 200，之后应当 401。

revoke all on function moose_rate_hit(text, integer, integer) from anon, authenticated;
grant execute on function moose_rate_hit(text, integer, integer) to service_role;