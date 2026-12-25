import { contentSecurityPolicy } from "./lib/csp";

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site is fully self-hosted (Pterodactyl, Docker, VPS, etc.).
  // Images uploaded via the admin live in /public/uploads/ and are
  // served by Next.js as static assets, so no special image config
  // is required. The default `next/image` optimizer handles them.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // Pages get their own from proxy.ts, which replaces this one.
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          // Other sites cannot reach into the pages or show their files.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        // The share picture is made to be shown on other sites.
        source: "/opengraph-image.png",
        headers: [
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
