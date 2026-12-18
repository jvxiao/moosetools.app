import Link from 'next/link';
import { cookies } from 'next/headers';
import { navLinks, site } from '@/lib/site';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';

export function AntlerMark({ className = 'brand__mark' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 21V9.5" />
      <path d="M12 13 5.2 8.4" />
      <path d="M12 13 18.8 8.4" />
      <path d="M5.2 8.4 3.4 4.6" />
      <path d="M5.2 8.4 6.4 3.6" />
      <path d="M18.8 8.4 20.6 4.6" />
      <path d="M18.8 8.4 17.6 3.6" />
    </svg>
  );
}

export async function Nav() {
  const cookieStore = await cookies();
  const email = verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value ?? '');

  return (
    <header className="nav">
      <div className="nav__inner">
        <Link href="/" className="brand" aria-label={`${site.name} home`}>
          <AntlerMark />
          <span>
            {site.name}
            <span className="brand__tld">.app</span>
          </span>
        </Link>

        <nav className="nav__links" aria-label="Main">
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="nav__link">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="nav__actions">
          {email ? (
            <Link href="/dashboard/" className="btn btn--ghost btn--sm">
              Account
            </Link>
          ) : (
            <>
              <Link href="/login/" className="btn btn--ghost btn--sm">
                Sign in
              </Link>
              <Link href="/signup/" className="btn btn--primary btn--sm">
                Sign up
              </Link>
            </>
          )}
          <Link href="/site-audit/" className="btn btn--ghost btn--sm">
            Check a page
          </Link>
          <Link href="/pricing/" className="btn btn--primary btn--sm">
            Pricing
          </Link>
        </div>
      </div>
    </header>
  );
}
