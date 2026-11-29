import { and, asc, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { db } from "@/lib/db/client";
import { entries, media, sections } from "@/lib/db/schema";
import { notDiaryPhoto } from "@/lib/diary";

export const dynamic = "force-dynamic";

function formatDate(d: Date | string | null) {
  if (!d) return null;
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

type GalleryMedia = {
  id: string;
  filename: string;
  width: number;
  height: number;
  altText: string | null;
  caption: string | null;
  folder: string | null;
  createdAt: Date | string;
  variants: { thumb: string; sm: string; md: string; lg: string };
};

export default async function GalleryPage() {
  const section = await db.query.sections.findFirst({
    where: and(eq(sections.slug, "gallery"), eq(sections.published, true)),
  });
  if (!section) notFound();

  // Notes / intro entries (descriptive text in the gallery section)
  const sectionEntries = await db
    .select()
    .from(entries)
    .where(eq(entries.sectionId, section.id))
    .orderBy(asc(entries.sortOrder), desc(entries.createdAt));

  // All photos in the library, grouped by folder.
  const allMedia: GalleryMedia[] = (
    await db
      .select({
        id: media.id,
        filename: media.filename,
        width: media.width,
        height: media.height,
        altText: media.altText,
        caption: media.caption,
        folder: media.folder,
        createdAt: media.createdAt,
        variants: media.variants,
      })
      .from(media)
      .where(notDiaryPhoto)
      .orderBy(desc(media.createdAt))
  ).map((row) => ({
    ...row,
    variants: row.variants as {
      thumb: string;
      sm: string;
      md: string;
      lg: string;
    },
  }));

  // Group by folder (null → "more")
  const groups = new Map<string, GalleryMedia[]>();
  for (const m of allMedia) {
    const key = (m.folder ?? "").trim() || "—";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }
  const sortedGroups = Array.from(groups.entries()).sort(([a], [b]) => {
    if (a === "—") return 1;
    if (b === "—") return -1;
    return a.localeCompare(b);
  });

  return (
    <>
      {/* ─── HERO ─── */}
      <section className="border-border/40 relative overflow-hidden border-b">
        <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center gap-5 px-4 pt-20 pb-16 text-center sm:px-6">
          <Badge
            variant="secondary"
            className="bg-accent/40 text-accent-foreground rounded-full px-3 py-1 text-xs tracking-wider uppercase"
          >
            gallery
          </Badge>
          <h1 className="font-heading text-gradient-brand text-5xl font-bold tracking-tight sm:text-7xl">
            {section.title}
          </h1>
          {section.subtitle ? (
            <p className="text-foreground/70 max-w-xl text-lg sm:text-xl">
              {section.subtitle}
            </p>
          ) : null}
          {section.description ? (
            <p className="text-muted-foreground max-w-2xl text-base leading-relaxed">
              {section.description}
            </p>
          ) : null}
        </div>
      </section>

      {/* ─── FOLDERS ─── */}
      {sortedGroups.length === 0 ? (
        <section className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
          <Card className="border-border/60 bg-card/60 border-dashed">
            <CardContent className="p-12 text-center">
              <p className="text-muted-foreground text-lg italic">
                no photos here yet — check back soon ♡
              </p>
            </CardContent>
          </Card>
        </section>
      ) : (
        <div className="mx-auto w-full max-w-6xl space-y-20 px-4 py-12 sm:px-6">
          {sortedGroups.map(([folder, list]) => (
            <section
              key={folder}
              id={folder === "—" ? "more" : `folder-${folder}`}
              className="space-y-5"
            >
              <header className="flex items-baseline justify-between gap-3">
                <h2 className="font-heading text-3xl font-semibold tracking-tight">
                  {folder === "—" ? "more" : folder}
                </h2>
                <p className="text-muted-foreground text-sm">
                  {list.length} {list.length === 1 ? "photo" : "photos"}
                </p>
              </header>

              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {list.map((m) => {
                  const v = m.variants;
                  const date = formatDate(m.createdAt);
                  return (
                    <li
                      key={m.id}
                      className="border-border/40 bg-card/40 group overflow-hidden rounded-xl border"
                    >
                      <a
                        href={v.lg}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-muted relative block aspect-square overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={v.md}
                          alt={m.altText ?? m.filename}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </a>
                      {(m.caption || date) && (
                        <div className="p-3">
                          {m.caption ? (
                            <p className="text-foreground/85 text-sm">
                              {m.caption}
                            </p>
                          ) : null}
                          {date ? (
                            <p className="text-muted-foreground mt-1 text-xs">
                              {date}
                            </p>
                          ) : null}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          {/* If there were hero/intro entries, show them at the bottom */}
          {sectionEntries.length > 0 ? (
            <section className="space-y-5">
              <h2 className="font-heading text-3xl font-semibold tracking-tight">
                notes
              </h2>
              <div className="space-y-4">
                {sectionEntries.map((e) => (
                  <Card key={e.id} className="border-border/40 bg-card/60">
                    <CardContent className="p-6">
                      {e.title ? (
                        <p className="font-heading text-xl font-semibold">
                          {e.title}
                        </p>
                      ) : null}
                      {e.body ? (
                        <p className="text-foreground/85 mt-2 text-base leading-relaxed whitespace-pre-wrap">
                          {e.body}
                        </p>
                      ) : null}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
