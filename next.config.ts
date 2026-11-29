import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The site is fully self-hosted (Pterodactyl, Docker, VPS, etc.).
  // Images uploaded via the admin live in /public/uploads/ and are
  // served by Next.js as static assets, so no special image config
  // is required. The default `next/image` optimizer handles them.
};

export default nextConfig;
