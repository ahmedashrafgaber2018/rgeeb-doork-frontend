import path from "node:path";

const doorkHost = (
  process.env.DOORK_API_URL ||
  process.env.NEXT_PUBLIC_DOORK_API_URL ||
  "https://doork.dev.rgeeb.com"
).replace(/\/+$/, "");

const authHost = (
  process.env.AUTH_API_URL ||
  process.env.NEXT_PUBLIC_AUTH_API_URL ||
  "https://front.d2.rgeeb.com"
).replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve("."),
  images: {
    unoptimized: true,
  },
  async rewrites() {
    // First-match routing (§2.2):
    // 1. Doork public & console routes -> Doork service (doork.dev.rgeeb.com)
    // 2. Everything else (/api/login, /api/login/2fa, /api/customer/profile, password reset) -> main backend (front.d2.rgeeb.com)
    // Local Next.js route handlers (/api/health) take precedence over rewrites.
    return [
      { source: "/api/p/:path*", destination: `${doorkHost}/api/p/:path*` },
      { source: "/api/t/:path*", destination: `${doorkHost}/api/t/:path*` },
      { source: "/api/customer/pager/:path*", destination: `${doorkHost}/api/customer/pager/:path*` },
      { source: "/api/customer/doork/:path*", destination: `${doorkHost}/api/customer/doork/:path*` },
      { source: "/api/:path*", destination: `${authHost}/api/:path*` },
    ];
  },
};

export default nextConfig;
