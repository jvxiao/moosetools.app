import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { pageMeta } from '@/lib/seo';
import { adminStats, listAdminUsers, requireAdmin } from '@/lib/admin';
import { AdminShell } from '@/components/AdminShell';

export const metadata: Metadata = pageMeta({
  title: 'Admin',
  description: 'Accounts and product stats for MooseTools.app.',
  path: '/admin/',
  noindex: true,
});

export const dynamic = 'force-dynamic';

/**
 * 管理面板。准入三道：
 *   1. 没有会话 → 正常登录页（否则管理员自己 cookie 过期会看到 404，很难排查）
 *   2. 有会话但不是管理员 → 404，不暴露这个路由存在
 *   3. 是管理员 → 渲染，页面上所有写操作再各自调一次 requireAdmin
 */
export default async function AdminPage() {
  const guard = await requireAdmin();
  if (!guard.ok && guard.code === 'unauthorized') redirect('/login/?next=/admin/');
  if (!guard.ok) notFound();

  const [stats, users] = await Promise.all([adminStats(), listAdminUsers({ limit: 25 })]);

  return (
    <AdminShell
      stats={stats}
      initialUsers={users.ok ? users.users : []}
      initialTotal={users.ok ? users.total : 0}
      viewer={guard.user.email}
      ok={users.ok}
    />
  );
}