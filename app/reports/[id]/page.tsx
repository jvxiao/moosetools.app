import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { pageMeta } from '@/lib/seo';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { ReportView } from '@/components/ReportView';

export const metadata: Metadata = pageMeta({
  title: 'Crawl report',
  description: 'Full-site crawl report with page scores and change comparison.',
  path: '/reports/',
  noindex: true,
});

type Params = { params: Promise<{ id: string }> };

export default async function ReportPage({ params }: Params) {
  const { id } = await params;
  const cookieStore = await cookies();
  const email = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value ?? '');
  if (!email) redirect('/login/');

  return (
    <section className="section">
      <div className="container container--narrow">
        <ReportView crawlId={id} />
      </div>
    </section>
  );
}
