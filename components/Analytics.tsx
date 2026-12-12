import Script from 'next/script';

/**
 * 只加载一个统计脚本，用环境变量决定，优先级从高到低：
 *   NEXT_PUBLIC_UMAMI_WEBSITE_ID=6638…  → Umami Cloud（无 cookie，支持自定义事件）
 *   NEXT_PUBLIC_PLAUSIBLE_DOMAIN=moosetools.app → Plausible，支持自定义事件
 *   NEXT_PUBLIC_CF_BEACON=<token>       → Cloudflare Web Analytics，只有浏览量
 * 只认第一个配了的：同时挂两个，同一个访客会被算两次，数字从此不可信。
 * 都不配时返回 null——不往页面上挂空的 script 标签。
 *
 * Umami 自托管的话把 NEXT_PUBLIC_UMAMI_HOST 指到自己的域名，默认官方云。
 */
export function Analytics() {
  const umamiId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID;
  const umamiHost = (process.env.NEXT_PUBLIC_UMAMI_HOST ?? 'https://cloud.umami.is').replace(
    /\/+$/,
    ''
  );
  const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  const cfBeacon = process.env.NEXT_PUBLIC_CF_BEACON;

  if (umamiId) {
    return (
      <Script
        defer
        data-website-id={umamiId}
        src={`${umamiHost}/script.js`}
        strategy="afterInteractive"
      />
    );
  }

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