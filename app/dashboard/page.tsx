import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { pageMeta } from '@/lib/seo';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { findUserByEmail } from '@/lib/users';
import { listChecks } from '@/lib/history';
import { listSites, listCrawls } from '@/lib/sites';
import { DashboardShell } from '@/components/DashboardShell';
import { isAdminAccount } from '@/lib/admin-stats';

export const metadata: Metadata = pageMeta({
  title: 'Dashboard',
  description: 'Your MooseTools account, monitored sites, crawl reports and recent checks.',
  path: '/dashboard/',
  noindex: true,
});

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const email = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value ?? '');
  if (!email) redirect('/login/');

  const user = await findUserByEmail(email);
  if (!user) redirect('/login/?error=error');

  const [history, sitesResult, crawlsResult] = await Promise.all([
    listChecks(email, 50),
    listSites(email),
    listCrawls(email, { limit: 30 }),
  ]);

  const checks = history.ok ? history.rows : [];
  const sites = sitesResult.ok ? sitesResult.data : [];
  const crawls = crawlsResult.ok ? crawlsResult.data : [];

  return (
    <DashboardShell
      user={user}
      checks={checks}
      sites={sites}
      crawls={crawls}
      admin={isAdminAccount(user, process.env.ADMIN_EMAILS ?? '')}
    />
  );
}
