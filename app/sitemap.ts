import { isCustomPage } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { hiddenPaths } from "@/lib/pages";
import { siteUrl } from "@/lib/utils";

import type { MetadataRoute } from "next";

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
  const [records, hidden] = await Promise.all([
    db.query.sections.findMany({
      orderBy: (s, { asc }) => asc(s.sortOrder),
    }),
    hiddenPaths(db),
  ]);
  const entry = (slug: string, lastModified?: Date) => ({
    url: `${siteUrl}/${slug}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  });

  // The gallery needs its record. The other menu pages answer without one.
  const menu = MENU_PAGES.flatMap((slug) => {
    const record = records.find((page) =>
      slug === "diary" || slug === "gallery"
        ? page.kind === slug
        : page.slug === slug,
    );
    if (hidden.includes(`/${slug}`) || (slug === "gallery" && !record)) {
      return [];
    }
    return [entry(slug, record?.updatedAt)];
  });
  const own = records
    .filter((page) => page.published && isCustomPage(page))
    .map((page) => entry(page.slug, page.updatedAt));

  return [
    { url: `${siteUrl}/`, changeFrequency: "weekly", priority: 1 },
    ...menu,
    ...own,
  ];
}
