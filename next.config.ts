import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "admin.destiny-eye.com",
    "manage.destiny-eye.com",
    "gallery.destiny-eye.com",
    "*.destiny-eye.com",
    "localhost",
    "127.0.0.1",
  ],
  images: {
    unoptimized: true,
  },
  async headers() {
    if (!isDev) return [];
    return [
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
