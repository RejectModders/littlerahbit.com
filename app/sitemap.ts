import type { MetadataRoute } from "next";

import { isCustomPage } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "http://localhost:3000";

export const dynamic = "force-dynamic";

// Pages on the menu. Any of them can have a record that renames or hides it.
const MENU_PAGES = [
  "diary",
  "gallery",
  "people",
  "pets",
  "about-me",
  "socials",
  "wishlist",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const records = await db.query.sections.findMany({
    orderBy: (s, { asc }) => asc(s.sortOrder),
  });

  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];

  // The diary page is listed below, whether or not its record exists yet.
  const pageUrls = records
    .filter(
      (s) =>
        s.published &&
        s.kind !== "diary" &&
        (isCustomPage(s) || MENU_PAGES.includes(s.slug)),
    )
    .map((s) => ({
      url: `${siteUrl}/${s.slug}`,
      lastModified: s.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }));

  // A page with its own record is listed above, or left out while hidden.
  const fixedUrls = ["diary", "people", "socials", "wishlist"]
    .filter(
      (slug) => !records.some((s) => s.slug === slug && s.kind !== "diary"),
    )
    .map((slug) => ({
      url: `${siteUrl}/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    }));

  return [...staticUrls, ...pageUrls, ...fixedUrls];
}
