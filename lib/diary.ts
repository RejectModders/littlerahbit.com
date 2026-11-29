import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
} from "drizzle-orm";
import { z } from "zod";

import type { openDatabase } from "./db/open";
import { entries, entryMedia, media, sections } from "./db/schema";
import { PROFILE_FOLDER } from "./photo-types";

type Db = ReturnType<typeof openDatabase>;

// Diary and profile pictures are uploaded into their own folders and stay out
// of the gallery, so one from a hidden or deleted entry does not show up there.
export const galleryPhoto = or(
  isNull(media.folder),
  notInArray(media.folder, ["diary", PROFILE_FOLDER]),
);

export const diaryId = z.string().regex(/^[\w-]{1,64}$/);

const diaryInput = z.object({
  id: diaryId,
  date: z.iso.date("Pick a date."),
  title: z
    .string()
    .trim()
    .min(1, "Give it a title.")
    .max(200, "Keep the title under 200 characters."),
  // Not trimmed: the text is shown exactly as it was typed.
  body: z
    .string()
    .max(50_000, "That is too long for one entry. Split it in two.")
    .refine((text) => text.trim() !== "", "Write something first."),
  mediaIds: z.array(diaryId).max(30, "Use up to 30 pictures per entry."),
});

export const formatDiaryDate = (date: Date) =>
  date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    // Entry dates are stored as UTC midnight.
    timeZone: "UTC",
  });

export const findDiary = (db: Db) =>
  db.query.sections.findFirst({
    where: eq(sections.kind, "diary"),
    orderBy: asc(sections.createdAt),
  });

export async function ensureDiary(db: Db) {
  const insert = (slug: string) =>
    db
      .insert(sections)
      .values({ slug, title: "dear diary", kind: "diary", sortOrder: 6 })
      .onConflictDoNothing();

  if (!(await findDiary(db))) await insert("diary");
  // A hand-made page may already use the "diary" address.
  if (!(await findDiary(db))) await insert(`diary-${Date.now()}`);
  return (await findDiary(db))!;
}

const withPictures = {
  media: { orderBy: asc(entryMedia.sortOrder), with: { media: true } },
} as const;

/** Newest first. `publicOnly` leaves out everything visitors must not see. */
export async function listDiary(
  db: Db,
  { publicOnly = false, limit }: { publicOnly?: boolean; limit?: number } = {},
) {
  const diary = await findDiary(db);
  if (!diary || (publicOnly && !diary.published)) return [];
  return db.query.entries.findMany({
    where: and(
      eq(entries.sectionId, diary.id),
      publicOnly ? isNotNull(entries.publishedAt) : undefined,
    ),
    orderBy: [desc(entries.publishedAt), desc(entries.createdAt)],
    limit,
    with: withPictures,
  });
}

export async function getDiaryEntry(db: Db, id: string) {
  const diary = await findDiary(db);
  if (!diary) return undefined;
  return db.query.entries.findFirst({
    where: and(eq(entries.id, id), eq(entries.sectionId, diary.id)),
    with: withPictures,
  });
}

/**
 * Creates the entry, or updates it when the id exists, so saving twice after a
 * lost connection does not make two. Returns messages when nothing was saved.
 */
export async function saveDiaryEntry(
  db: Db,
  input: unknown,
): Promise<string[]> {
  const parsed = diaryInput.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => i.message);
  const { id, date, title, body } = parsed.data;
  const mediaIds = [...new Set(parsed.data.mediaIds)];

  const diary = await ensureDiary(db);
  const existing = await db.query.entries.findFirst({
    where: eq(entries.id, id),
  });
  if (existing && existing.sectionId !== diary.id) {
    return ["That is not a diary entry."];
  }
  if (
    mediaIds.length > 0 &&
    (await db.$count(media, inArray(media.id, mediaIds))) !== mediaIds.length
  ) {
    return [
      "One of the pictures is no longer in your photo library. Remove it and save again.",
    ];
  }

  db.transaction((tx) => {
    const values = {
      title,
      body,
      publishedAt: new Date(`${date}T00:00:00Z`),
      updatedAt: new Date(),
    };
    tx.insert(entries)
      .values({ id, sectionId: diary.id, ...values })
      .onConflictDoUpdate({ target: entries.id, set: values })
      .run();
    tx.delete(entryMedia).where(eq(entryMedia.entryId, id)).run();
    if (mediaIds.length > 0) {
      tx.insert(entryMedia)
        .values(
          mediaIds.map((mediaId, sortOrder) => ({
            entryId: id,
            mediaId,
            sortOrder,
          })),
        )
        .run();
    }
  });
  return [];
}

/** Removes a diary entry and its picture links. The photos themselves stay. */
export async function deleteDiaryEntry(db: Db, id: string) {
  const diary = await findDiary(db);
  if (!diary) return;
  await db
    .delete(entries)
    .where(and(eq(entries.id, id), eq(entries.sectionId, diary.id)));
}
