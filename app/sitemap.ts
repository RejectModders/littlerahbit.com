import { and, asc, eq, ne } from "drizzle-orm";
import type { MetadataRoute } from "next";

import { db } from "@/lib/db/client";
import { sections } from "@/lib/db/schema";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "http://localhost:3000";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const list = await db
    .select({ slug: sections.slug, updatedAt: sections.updatedAt })
    .from(sections)
    // The diary page is listed below, whether or not its section exists yet.
    .where(and(eq(sections.published, true), ne(sections.kind, "diary")))
    .orderBy(asc(sections.sortOrder));

  const staticUrls: MetadataRoute.Sitemap = [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];

  const sectionUrls = list.map((s) => ({
    url: `${siteUrl}/${s.slug}`,
    lastModified: s.updatedAt,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  // A page with its own record is listed above, or left out while hidden.
  const recorded = await db
    .select({ slug: sections.slug })
    .from(sections)
    .where(ne(sections.kind, "diary"));
  const fixedUrls = ["diary", "people", "socials", "wishlist"]
    .filter((slug) => !recorded.some((row) => row.slug === slug))
    .map((slug) => ({
      url: `${siteUrl}/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    }));

  return [...staticUrls, ...sectionUrls, ...fixedUrls];
}
