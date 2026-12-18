import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { LoginForm } from '@/components/LoginForm';

export const metadata: Metadata = pageMeta({
  title: 'Sign in',
  description: 'Sign in to MooseTools with an email link. No password.',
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
        <span className="eyebrow">Account</span>
        <h1 className="login__title">Sign in with your email</h1>
        <p className="login__lead">
          No password. We email you a link that signs you in — and creates your account if this is
          your first time.
        </p>
        <LoginForm error={error} />
      </div>
    </section>
  );
}
