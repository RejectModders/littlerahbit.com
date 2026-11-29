import "@/lib/env";
import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { entries, media, sections } from "@/lib/db/schema";

export type HomeData = {
  featured: {
    id: string;
    altText: string | null;
    caption: string | null;
    variants: { thumb: string; sm: string; md: string; lg: string };
  }[];
  recentPoems: {
    id: string;
    title: string | null;
    body: string;
    sectionId: string;
    publishedAt: Date | null;
    createdAt: Date;
  }[];
};

/**
 * Returns the data needed for the home page in two parallel queries.
 *
 * Returns empty arrays if the database is not yet migrated or seeded —
 * the home page should still render with a friendly empty state.
 */
export async function getHomeData(): Promise<HomeData> {
  try {
    const [featuredRows, poemsSection] = await Promise.all([
      db
        .select({
          id: media.id,
          altText: media.altText,
          caption: media.caption,
          variants: media.variants,
        })
        .from(media)
        .orderBy(desc(media.createdAt))
        .limit(2),
      db.query.sections.findFirst({
        where: and(eq(sections.kind, "poems"), eq(sections.published, true)),
      }),
    ]);

    const recentPoems = poemsSection
      ? await db
          .select({
            id: entries.id,
            title: entries.title,
            body: entries.body,
            sectionId: entries.sectionId,
            publishedAt: entries.publishedAt,
            createdAt: entries.createdAt,
          })
          .from(entries)
          .where(eq(entries.sectionId, poemsSection.id))
          .orderBy(desc(entries.updatedAt))
          .limit(1)
      : [];

    return {
      featured: featuredRows.map((m) => ({
        ...m,
        variants: m.variants as {
          thumb: string;
          sm: string;
          md: string;
          lg: string;
        },
      })),
      recentPoems,
    };
  } catch {
    return { featured: [], recentPoems: [] };
  }
}
