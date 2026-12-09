import path from "node:path";

const doorkHost = (
  process.env.DOORK_API_URL ||
  process.env.NEXT_PUBLIC_DOORK_API_URL ||
  "https://doork.dev.rgeeb.com"
).replace(/\/+$/, "");

const authHost = (
  process.env.AUTH_API_URL ||
  process.env.NEXT_PUBLIC_AUTH_API_URL ||
  "https://api.dev.rgeeb.com"
).replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve("."),
  compress: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "recharts",
      "date-fns",
      "@ahmedashrafgaber2018/ui",
    ],
  },
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/(icons|fonts)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/(sw.js|pager-sw.js|manifest.json)",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ];
  },
  async rewrites() {
    // First-match routing (§2.2):
    // 1. Doork public & console routes -> Doork service (doork.dev.rgeeb.com)
    // 2. Everything else (/api/login, /api/login/2fa, /api/customer/profile, password reset) -> main backend
    // Local Next.js route handlers (/api/health) take precedence over rewrites.
    return [
      { source: "/api/p/:path*", destination: `${doorkHost}/api/p/:path*` },
      { source: "/api/t/:path*", destination: `${doorkHost}/api/t/:path*` },
      { source: "/api/customer/pager/:path*", destination: `${doorkHost}/api/customer/pager/:path*` },
      { source: "/api/:path*", destination: `${authHost}/api/:path*` },
    ];
  },
};

export default nextConfig;
