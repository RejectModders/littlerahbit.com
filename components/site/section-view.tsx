import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { notFound } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { db } from "@/lib/db/client";
import { entries, entryMedia, media, sections } from "@/lib/db/schema";

import { GalleryMasonry } from "./gallery-masonry";
import { PoemCard } from "./poem-card";

type Props = {
  slug: string;
};

type MediaRow = typeof media.$inferSelect;

function formatEntryDate(d: Date | string | null) {
  if (!d) return null;
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export async function SectionView({ slug }: Props) {
  const section = await db.query.sections.findFirst({
    where: and(eq(sections.slug, slug), eq(sections.published, true)),
  });

  if (!section) notFound();

  // Sort by publishedAt when set, else createdAt. Newest first.
  const sectionEntries = await db
    .select()
    .from(entries)
    .where(eq(entries.sectionId, section.id))
    .orderBy(sql`coalesce(${entries.publishedAt}, ${entries.createdAt}) desc`);

  const entryIds = sectionEntries.map((e) => e.id);

  const allMedia: (typeof entryMedia.$inferSelect & MediaRow)[] =
    entryIds.length === 0
      ? []
      : await db
          .select({
            entryId: entryMedia.entryId,
            mediaId: entryMedia.mediaId,
            sortOrder: entryMedia.sortOrder,
            id: media.id,
            filename: media.filename,
            mime: media.mime,
            width: media.width,
            height: media.height,
            bytes: media.bytes,
            altText: media.altText,
            caption: media.caption,
            description: media.description,
            folder: media.folder,
            variants: media.variants,
            uploadedById: media.uploadedById,
            createdAt: media.createdAt,
          })
          .from(entryMedia)
          .innerJoin(media, eq(entryMedia.mediaId, media.id))
          .where(inArray(entryMedia.entryId, entryIds))
          .orderBy(asc(entryMedia.sortOrder));

  const grouped = new Map<string, MediaRow[]>();
  for (const m of allMedia) {
    if (!grouped.has(m.entryId)) grouped.set(m.entryId, []);
    grouped.get(m.entryId)!.push(m);
  }

  return (
    <>
      {/* ─── HERO ─── */}
      <section className="border-border/40 relative overflow-hidden border-b">
        <div className="relative mx-auto flex w-full max-w-4xl flex-col items-center gap-5 px-4 pt-20 pb-16 text-center sm:px-6">
          <Badge
            variant="secondary"
            className="bg-accent/40 text-accent-foreground rounded-full px-3 py-1 text-xs tracking-wider uppercase"
          >
            {labelFor(section.kind)}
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

      {/* ─── ENTRIES ─── */}
      <section className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
        {sectionEntries.length === 0 ? (
          <Card className="border-border/60 bg-card/60 border-dashed">
            <CardContent className="p-12 text-center">
              <p className="text-muted-foreground text-lg italic">
                nothing here yet — check back soon ♡
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="flex flex-col gap-10">
            {sectionEntries.map((entry, i) => {
              const itemMedia = grouped.get(entry.id) ?? [];
              if (section.kind === "poems" || entry.kind === "poem") {
                return (
                  <PoemCard
                    key={entry.id}
                    entry={entry}
                    media={itemMedia}
                    index={i}
                  />
                );
              }
              if (section.kind === "gallery" || entry.kind === "caption") {
                return (
                  <GalleryEntry
                    key={entry.id}
                    entry={entry}
                    media={itemMedia}
                    index={i}
                  />
                );
              }
              return (
                <Card
                  key={entry.id}
                  className="reveal border-border/60 bg-card/70"
                  style={{ animationDelay: `${i * 60}ms` }}
                  id={`entry-${entry.id}`}
                >
                  <CardContent className="p-6 sm:p-8">
                    {(() => {
                      const date = formatEntryDate(entry.publishedAt);
                      return entry.title || date ? (
                        <div className="flex flex-wrap items-baseline justify-between gap-3">
                          {entry.title ? (
                            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                              {entry.title}
                            </h2>
                          ) : (
                            <span />
                          )}
                          {date ? (
                            <time
                              dateTime={new Date(
                                entry.publishedAt!,
                              ).toISOString()}
                              className="text-muted-foreground text-sm"
                            >
                              {date}
                            </time>
                          ) : null}
                        </div>
                      ) : null;
                    })()}
                    <p className="text-foreground/85 mt-3 text-lg leading-relaxed whitespace-pre-wrap">
                      {entry.body}
                    </p>
                    {itemMedia.length > 0 ? (
                      <GalleryMasonry media={itemMedia} />
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function GalleryEntry({
  entry,
  media: mediaItems,
  index,
}: {
  entry: typeof entries.$inferSelect;
  media: MediaRow[];
  index: number;
}) {
  return (
    <article
      className="reveal flex flex-col gap-5"
      id={`entry-${entry.id}`}
      style={{ animationDelay: `${index * 60}ms` }}
    >
      {mediaItems.length > 0 ? <GalleryMasonry media={mediaItems} /> : null}
      {entry.title || entry.body ? (
        <div className="bg-card/60 border-border/60 rounded-2xl border p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            {entry.title ? (
              <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
                {entry.title}
              </h2>
            ) : (
              <span />
            )}
            {(() => {
              const date = formatEntryDate(entry.publishedAt);
              return date ? (
                <time
                  dateTime={new Date(entry.publishedAt!).toISOString()}
                  className="text-muted-foreground text-sm"
                >
                  {date}
                </time>
              ) : null;
            })()}
          </div>
          {entry.body ? (
            <p className="text-foreground/85 mt-2 text-lg leading-relaxed whitespace-pre-wrap">
              {entry.body}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function labelFor(kind: string) {
  switch (kind) {
    case "about":
      return "about me";
    case "relationship":
      return "us";
    case "poems":
      return "poems";
    case "interests":
      return "interests";
    case "pets":
      return "pets";
    case "gallery":
      return "gallery";
    default:
      return "page";
  }
}
