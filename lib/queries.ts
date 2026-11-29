import "@/lib/env";
import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { media, sections } from "@/lib/db/schema";
import { listDiary, notDiaryPhoto } from "@/lib/diary";

export type HomeData = {
  featured: {
    id: string;
    altText: string | null;
    caption: string | null;
    variants: { thumb: string; sm: string; md: string; lg: string };
  }[];
  latestEntry: {
    id: string;
    title: string | null;
    body: string;
    publishedAt: Date | null;
  } | null;
};

/**
 * Returns the data needed for the home page in two parallel queries.
 *
 * Returns empty arrays if the database is not yet migrated or seeded —
 * the home page should still render with a friendly empty state.
 */
export async function getHomeData(): Promise<HomeData> {
  try {
    const gallerySection = await db.query.sections.findFirst({
      where: and(eq(sections.kind, "gallery"), eq(sections.published, true)),
    });

    // Photos stay off the home page while the gallery is hidden.
    const featuredRows = gallerySection
      ? await db
          .select({
            id: media.id,
            altText: media.altText,
            caption: media.caption,
            variants: media.variants,
          })
          .from(media)
          .where(notDiaryPhoto)
          .orderBy(desc(media.createdAt))
          .limit(2)
      : [];

    const [latestEntry = null] = await listDiary(db, {
      publicOnly: true,
      limit: 1,
    });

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
      latestEntry,
    };
  } catch {
    return { featured: [], latestEntry: null };
  }
}
