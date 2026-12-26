import type { NextConfig } from "next";

const apiInternalUrl = process.env.API_INTERNAL_URL || "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@dhasara/shared"],
  eslint: {
    ignoreDuringBuilds: false,
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    // On Vercel Services, top-level vercel.json rewrites route /api/(.*) to the api service.
    if (process.env.VERCEL) {
      return [];
    }
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiInternalUrl}/api/v1/:path*`,
      },
      {
        source: "/api/docs/:path*",
        destination: `${apiInternalUrl}/api/docs/:path*`,
      },
      {
        source: "/api/docs",
        destination: `${apiInternalUrl}/api/docs`,
      },
    ];
  },
};

export default nextConfig;

