import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { LoginForm } from '@/components/LoginForm';

export const metadata: Metadata = pageMeta({
  title: 'Sign in',
  description: 'Sign in to your MooseTools account.',
  path: '/login/',
  noindex: true,
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <section className="section">
      <div className="container container--narrow">
        <div className="auth-head">
          <span className="eyebrow">Account</span>
          <h1 className="login__title">Sign in</h1>
          <p className="login__lead">Welcome back. Sign in to your MooseTools account.</p>
        </div>
        <LoginForm error={error} />
      </div>
    </section>
  );
}
