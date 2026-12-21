/**
 * /admin 的写入口：列用户、改套餐/积分/确认状态/管理员标记。
 * 读数据走服务端页面（app/admin/page.tsx），这里只服务表格里的交互。
 *
 * 权限：requireAdmin()。未登录 401，非管理员 403 —— 403 不透露目标账户是否存在。
 */
import { NextResponse } from 'next/server';
import { listAdminUsers, requireAdmin, updateAdminUser, type AdminPatch } from '@/lib/admin';
import { isAdminAccount } from '@/lib/admin-stats';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function denied(code: 'unauthorized' | 'forbidden') {
  return code === 'unauthorized'
    ? NextResponse.json({ ok: false, code, error: 'Sign in first.' }, { status: 401 })
    : NextResponse.json({ ok: false, code, error: 'Not found.' }, { status: 403 });
}

export async function GET(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return denied(guard.code);

  const url = new URL(req.url);
  const search = (url.searchParams.get('q') ?? '').slice(0, 120);
  const limit = Number(url.searchParams.get('limit') ?? 25) || 25;

  const result = await listAdminUsers({ search, limit });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, code: result.code, error: 'Could not read accounts.' },
      { status: 503 }
    );
  }
  return NextResponse.json(
    { ok: true, users: result.users, total: result.total },
    { headers: { 'cache-control': 'no-store' } }
  );
}

export async function PATCH(req: Request) {
  const guard = await requireAdmin();
  if (!guard.ok) return denied(guard.code);

  let body: (AdminPatch & { email?: string }) | null = null;
  try {
    body = (await req.json()) as AdminPatch & { email?: string };
  } catch {
    body = null;
  }
  if (!body || !body.email) {
    return NextResponse.json({ ok: false, code: 'missing-email', error: 'Pass the account email.' }, { status: 400 });
  }

  const email = String(body.email).trim().toLowerCase();

  // 把自己降级或取消确认会让面板立刻把自己锁在外面，直接从入口挡掉。
  if (email === guard.user.email.toLowerCase()) {
    if (body.admin === false) {
      return NextResponse.json(
        { ok: false, code: 'self-demote', error: 'You cannot remove your own admin access.' },
        { status: 400 }
      );
    }
    if (body.confirm === false) {
      return NextResponse.json(
        { ok: false, code: 'self-unconfirm', error: 'You cannot unconfirm your own account.' },
        { status: 400 }
      );
    }
  }

  const result = await updateAdminUser(email, {
    plan: body.plan,
    credits: typeof body.credits === 'number' ? body.credits : undefined,
    addCredits: typeof body.addCredits === 'number' ? body.addCredits : undefined,
    confirm: typeof body.confirm === 'boolean' ? body.confirm : undefined,
    admin: typeof body.admin === 'boolean' ? body.admin : undefined,
  });

  if (!result.ok) {
    const status = result.code === 'not-found' ? 404 : result.code === 'invalid' ? 400 : result.code === 'not-configured' ? 503 : 502;
    return NextResponse.json(
      { ok: false, code: result.code, error: result.error ?? 'Could not update the account.' },
      { status }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      user: result.user,
      // 前端据此决定是否显示 Admin 入口，避免刷新前状态错位。
      isAdmin: isAdminAccount(result.user, process.env.ADMIN_EMAILS ?? ''),
    },
    { headers: { 'cache-control': 'no-store' } }
  );
}