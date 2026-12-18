import Link from 'next/link';
import { footerLinks, site } from '@/lib/site';
import { AntlerMark } from './AntlerMark';

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Link href="/" className="brand">
              <AntlerMark />
              <span>
                {site.name}
                <span className="brand__tld">.app</span>
              </span>
            </Link>
            <p className="footer__brand-text">
              Page checks for people who ship sites for other people. Ten checks free on any URL,
              full-site crawls on a schedule for $19. No ads, no ad networks, no forced
              signup.
            </p>
          </div>

          {footerLinks.map((group) => (
            <div key={group.title}>
              <div className="footer__title">{group.title}</div>
              <ul className="footer__links">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} {site.name}. All rights reserved.</span>
          <span className="mono">
            {site.domain} · HTTPS only, enforced by the registry
          </span>
        </div>
      </div>
    </footer>
  );
}