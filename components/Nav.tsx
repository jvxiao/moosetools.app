import Link from 'next/link';
import { cookies } from 'next/headers';
import { navLinks, site } from '@/lib/site';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { AntlerMark } from './AntlerMark';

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
            <>
              <Link href="/dashboard/" className="btn btn--ghost btn--sm">
                Account
              </Link>
              <Link href="/site-audit/" className="btn btn--primary btn--sm">
                Check a page
              </Link>
            </>
          ) : (
            <>
              <Link href="/login/" className="btn btn--ghost btn--sm">
                Sign in
              </Link>
              <Link href="/site-audit/" className="btn btn--primary btn--sm">
                Check a page
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
