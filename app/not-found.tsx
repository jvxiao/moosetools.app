import Link from 'next/link';
import { CHECK_LINKS } from '@/lib/checks';
import { site } from '@/lib/site';

/**
 * 404 不写「This tool hasn't shipped yet」——那个说法只对 /tools/<future> 成立，
 * 对别的死链就是答非所问。这里给三件事：最可能的去处、六个检查入口、一句能直接写信的邮箱。
 * 服务端渲染，不带任何客户端代码：404 是流量最脏的页面，不该再让它下载 JS。
 */
export default function NotFound() {
  return (
    <div className="container">
      <div className="not-found">
        <p className="not-found__code">404 · NOT FOUND</p>
        <h1 className="not-found__title">Nothing lives at this address</h1>
        <p className="not-found__sub">
          An old bookmark, a link from a draft, or a tool that is still on the roadmap. Nothing was
          deleted silently — this site has never had a page here that later went away.
        </p>

        <div className="not-found__actions">
          <Link href="/site-audit/" className="btn btn--primary">
            Check a page instead
          </Link>
          <Link href="/tools/" className="btn btn--ghost">
            All checks
          </Link>
        </div>

        <div className="not-found__grid">
          <div>
            <span className="not-found__kicker">Most likely you wanted</span>
            <ul>
              <li>
                <Link href="/site-audit/">The free page check</Link> — ten checks on one URL
              </li>
              <li>
                <Link href="/pricing/">Pricing</Link> — what the scheduled crawl adds
              </li>
              <li>
                <Link href="/changelog/">Changelog</Link> — what shipped, and when
              </li>
            </ul>
          </div>
          <div>
            <span className="not-found__kicker">Single checks</span>
            <ul>
              {CHECK_LINKS.map((check) => (
                <li key={check.kind}>
                  <Link href={`/check/${check.kind}/`}>{check.name}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="not-found__mail">
          If a link on this site sent you here, that is a bug worth knowing about:{' '}
          <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      </div>
    </div>
  );
}