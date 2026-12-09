import path from "node:path";

const doorkHost = (process.env.DOORK_API_URL || process.env.NEXT_PUBLIC_DOORK_API_URL || "https://doork.dev.rgeeb.com").replace(
  /\/+$/,
  "",
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve("."),
  images: {
    unoptimized: true,
  },
  async rewrites() {
    // Public diner & TV board pages call /api/p/* and /api/t/* on this app's own origin (§2.2).
    // Note: Doork has no /api/board route — the TV board calls /api/p/{token}/board.
    return [
      {
        source: "/api/p/:path*",
        destination: `${doorkHost}/api/p/:path*`,
      },
      {
        source: "/api/t/:path*",
        destination: `${doorkHost}/api/t/:path*`,
      },
    ];
  },
};

export default nextConfig;
