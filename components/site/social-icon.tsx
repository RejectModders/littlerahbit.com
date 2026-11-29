import type { Platform } from "@/lib/social-types";

// Simple line drawings made for this site, not the companies' own logos.
const PATHS: Record<Platform, string> = {
  instagram:
    "M8 3h8a5 5 0 015 5v8a5 5 0 01-5 5H8a5 5 0 01-5-5V8a5 5 0 015-5zM12 8a4 4 0 100 8 4 4 0 100-8zM17.5 6.5h.01",
  tiktok: "M13 3v13a4.5 4.5 0 11-4.5-4.500M13 3c.5 3 3 5.500 6 5.800",
  youtube:
    "M6 5h12a4 4 0 014 4v6a4 4 0 01-4 4H6a4 4 0 01-4-4V9a4 4 0 014-4zM10 9l5 3-5 3z",
  twitch: "M4 3h16v11l-4 4h-4l-3 3v-3H4zM11 8v5M16 8v5",
  discord:
    "M8 6c2.500-1 5.500-1 8 0 3 3.500 4.500 7.500 4 11-1.500 1.200-3 1.800-4.500 2l-1-2.200M8 6c-3 3.500-4.500 7.500-4 11 1.500 1.200 3 1.800 4.500 2l1-2.200c1.700.5 3.300.5 5 0M9 12.500v.5M15 12.500v.5",
  steam:
    "M3.500 15A9 9 0 1112 21a9 9 0 01-5-1.500M15 6a3 3 0 110 6 3 3 0 110-6zM3.500 14l6 2.500M12.500 11l-3 3.500M9 14.500a2.500 2.500 0 11-.01 0z",
  spotify:
    "M12 3a9 9 0 110 18 9 9 0 110-18zM7 9c3.500-1 7-.5 10 1M7.500 12.500c3-.8 6-.4 8.500 1M8 16c2.500-.5 4.500-.3 6.500.8",
  pinterest:
    "M9 20.500l3-10.500M10 14c3.500 2 7-.5 6.500-4C16 7 11.500 5.500 8.800 8c-1.500 1.500-1.600 3.500-.8 4.800M7 19a9 9 0 113 1.800",
  tumblr:
    "M10 3v4.500H7v3h3V16c0 4 3.500 6 7.500 4v-3c-2 1-4 .8-4-1.500v-5H17v-3h-3.500V3z",
  snapchat:
    "M12 3c3 0 5 2.200 5 5v3l3 1-2.500 1.500c.5 2 2 3 3.500 3.500-1 1.200-2.500 1-3.500 1.500s-1 2-2.500 2-1.800.5-3 .5-1.500-.5-3-.5-1.500-1.500-2.500-2-2.500-.3-3.500-1.500c1.500-.5 3-1.500 3.500-3.500L4 12l3-1V8c0-2.800 2-5 5-5z",
  x: "M4 4h4l12 16h-4zM4 20l7-8M20 4l-7 8",
  other:
    "M10 14a4 4 0 005.700 0l3-3A4 4 0 0013 5.300l-1.500 1.500M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1.500-1.500",
};

export function SocialIcon({ platform }: { platform: Platform }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-7"
    >
      <path d={PATHS[platform]} />
    </svg>
  );
}
