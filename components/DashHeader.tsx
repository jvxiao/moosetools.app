import Link from 'next/link';
import { AntlerMark } from './AntlerMark';
import { site } from '@/lib/site';

/**
 * dashboard 专用的精简顶栏：替代全站营销导航。
 * 只留品牌（回首页）和一个检查入口；账户、登出都在侧边栏的 Account 区块里。
 */
export function DashHeader() {
  return (
    <header className="dash-header">
      <div className="dash-header__inner">
        <Link href="/" className="brand" aria-label={`${site.name} home`}>
          <AntlerMark />
          <span>
            {site.name}
            <span className="brand__tld">.app</span>
          </span>
        </Link>
        <Link className="btn btn--ghost btn--sm" href="/site-audit/">
          Check a page
        </Link>
      </div>
    </header>
  );
}
