/** @type {import('next').NextConfig} */
const nextConfig = {
  // 纯静态导出：`next build` 直接产出可托管的 out/ 目录
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;