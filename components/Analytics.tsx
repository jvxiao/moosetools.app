import Script from 'next/script';

/**
 * 只加载一个统计脚本，用环境变量决定：
 *   NEXT_PUBLIC_PLAUSIBLE_DOMAIN=moosetools.app  → Plausible，支持自定义事件
 *   NEXT_PUBLIC_CF_BEACON=<token>                → Cloudflare Web Analytics，只有浏览量
 * 两个都配时优先 Plausible，否则同一个访客会被算两次。
 * 都不配时不渲染任何东西——不往页面上挂空的 script 标签。
 */
export function Analytics() {
  const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  const cfBeacon = process.env.NEXT_PUBLIC_CF_BEACON;

  if (plausibleDomain) {
    return (
      <Script
        defer
        data-domain={plausibleDomain}
        src="https://plausible.io/js/script.js"
        strategy="afterInteractive"
      />
    );
  }

  if (cfBeacon) {
    return (
      <Script
        defer
        src="https://static.cloudflareinsights.com/beacon.min.js"
        data-cf-beacon={JSON.stringify({ token: cfBeacon })}
        strategy="afterInteractive"
      />
    );
  }

  return null;
}