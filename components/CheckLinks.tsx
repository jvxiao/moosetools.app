import Link from 'next/link';
import { CHECK_LINKS } from '@/lib/checks';

/**
 * 结果页和分享页底部的站内出口。
 *
 * 这两个页面此前只朝外指（pricing、mail），一个访客看完报告就走到头了。
 * 带 target 时把刚查过的域名带过去，/check/[kind]/ 会自己跑起来——人不用再输一遍。
 */
export function CheckLinks({
  target,
  title = 'The same page, six more ways',
}: {
  target?: string;
  title?: string;
}) {
  const suffix = target ? `?url=${encodeURIComponent(target)}` : '';

  return (
    <section className="more-checks">
      <div className="more-checks__head">
        <h3 className="more-checks__title">{title}</h3>
        <p className="more-checks__note">
          Each one asks a single question and answers it on one screen. Free, no signup.
        </p>
      </div>
      <ul className="more-checks__grid">
        {CHECK_LINKS.map((check) => (
          <li key={check.kind}>
            <Link className="more-checks__item" href={`/check/${check.kind}/${suffix}`}>
              <span className="more-checks__nav">{check.nav}</span>
              <span className="more-checks__blurb">{check.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}