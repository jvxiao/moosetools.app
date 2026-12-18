import type { Metadata } from 'next';
import { pageMeta } from '@/lib/seo';
import { SignupForm } from '@/components/SignupForm';

export const metadata: Metadata = pageMeta({
  title: 'Create account',
  description: 'Create a MooseTools account. New accounts start with 25 credits.',
  path: '/signup/',
  noindex: true,
});

export default function SignupPage() {
  return (
    <section className="section">
      <div className="container container--narrow">
        <div className="auth-head">
          <span className="eyebrow">Account</span>
          <h1 className="login__title">Create an account</h1>
          <p className="login__lead">
            New accounts start with 25 credits, reserved for scheduled crawls. Single-page checks
            stay free.
          </p>
        </div>
        <SignupForm />
      </div>
    </section>
  );
}
