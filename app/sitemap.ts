import { asc, eq } from "drizzle-orm";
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
    .where(eq(sections.published, true))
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

  return [...staticUrls, ...sectionUrls];
}
