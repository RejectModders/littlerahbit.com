import { asc, desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { Sparkle } from "@/components/site/decorations";
import { PhotoGallery } from "@/components/site/photo-gallery";
import { db } from "@/lib/db/client";
import { entries } from "@/lib/db/schema";
import { listGallery } from "@/lib/photos";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Game Photos" };

export const dynamic = "force-dynamic";

export default async function GalleryPage() {
  const gallery = await listGallery(db);
  if (!gallery) notFound();
  const { section, photos } = gallery;

  // Notes written for this page in the admin area.
  const notes = await db
    .select()
    .from(entries)
    .where(eq(entries.sectionId, section.id))
    .orderBy(asc(entries.sortOrder), desc(entries.createdAt));

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-4 pb-12 min-[1000px]:px-6">
      <header className="rise">
        <h1 className="text-[44px] leading-tight font-bold wrap-anywhere min-[720px]:text-6xl">
          {section.title}
        </h1>
        {section.subtitle ? <p>{section.subtitle}</p> : null}
        {section.description ? <p>{section.description}</p> : null}
      </header>

      {photos.length === 0 ? (
        <div className="border-orchid bg-secondary flex flex-col items-center gap-2 rounded-[28px] border-2 border-dashed px-6 py-12 text-center">
          <Sparkle />
          <h2 className="text-[34px] leading-tight font-bold">
            nothing here just yet
          </h2>
          <p>New pictures will show up here soon. Come back and have a peek.</p>
        </div>
      ) : (
        <PhotoGallery photos={photos} />
      )}

      {notes.map((note) => (
        <article
          key={note.id}
          id={`entry-${note.id}`}
          className="bg-card border-border rounded-[20px] border p-5 wrap-anywhere"
        >
          {note.title ? (
            <h2 className="text-[30px] leading-tight font-bold">
              {note.title}
            </h2>
          ) : null}
          <p className="whitespace-pre-wrap">{note.body}</p>
        </article>
      ))}
    </div>
  );
}
