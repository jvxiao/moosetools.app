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
          <span>{site.name}</span>
        </Link>

        <nav className="nav__links" aria-label="Main">
          {navLinks.map((link) =>
            link.menu ? (
              // 悬浮下拉走纯 CSS（hover + focus-within），不引客户端 JS：
              // 键盘 Tab 到链接上同样会展开，触屏则由链接本身直达 /tools/。
              <div className="nav__item" key={link.href}>
                <Link href={link.href} className="nav__link nav__link--menu">
                  {link.label}
                  <span className="nav__chev" aria-hidden="true" />
                </Link>
                <div className="nav__menu">
                  <div className="nav__menu-panel">
                    <div className="nav__menu-title">{link.menuTitle ?? link.label}</div>
                    <ul className="nav__menu-list">
                      {link.menu.map((item) => (
                        <li key={item.href}>
                          <Link href={item.href} className="nav__menu-link">
                            <span className="nav__menu-label">{item.label}</span>
                            <span className="nav__menu-hint">{item.hint}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                    <Link href={link.href} className="nav__menu-all">
                      All checks and tools
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <Link key={link.href} href={link.href} className="nav__link">
                {link.label}
              </Link>
            )
          )}
        </nav>

        <div className="nav__actions">
          {email ? (
            <Link href="/dashboard/" className="btn btn--ghost btn--sm">
              Dashboard
            </Link>
          ) : (
            <Link href="/login/" className="btn btn--primary btn--sm">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
