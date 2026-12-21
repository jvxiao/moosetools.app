-- moosetools · 管理员标记
--
-- /admin 面板的准入靠这张表上的一列，而不是「谁是第一个用户」这种约定。
-- 应用层读 users.isAdmin（见 lib/users.ts），纯前端无法伪造：每次请求都会
-- 回库取这一列，cookie 里只有邮箱。
--
-- 另有一条环境变量后门 ADMIN_EMAILS（逗号分隔），给本地开发和
-- 「刚建库还没执行本脚本」的情况兜底，两者满足其一即为管理员。
--
-- 用法：Supabase → SQL Editor → 整段粘贴执行。可重复执行，不会报错。

alter table public.moose_users
  add column if not exists is_admin boolean not null default false;

comment on column public.moose_users.is_admin is
  'Grants access to /admin (user list + product stats). Set manually, never written by the app.';

-- 首个账户设为管理员。已经改成别的邮箱就直接改这一行，或者执行完本脚本后
-- 单独跑一句：update moose_users set is_admin = true where email = '...';
update public.moose_users
   set is_admin = true
 where email = '2805431021@qq.com';

-- 常用查询：
--   所有管理员：select email, created_at from moose_users where is_admin order by created_at;
--   取消管理员：update moose_users set is_admin = false where email = '...';