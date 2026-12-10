/** @type {import('next').NextConfig} */
const nextConfig = {
  // 不再静态导出：/api/check 需要一个真实的服务端来抓取目标页面。
  // 输出仍是纯静态页面 + 单个 Serverless 函数，可以部署在 Vercel/Netlify/自建 Node。
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;