import { and, asc, count, desc, eq } from "drizzle-orm";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";

import { entries, entryMedia, media, sections } from "./db/schema";
import { diaryId, notDiaryPhoto } from "./diary";
import { PHOTO_TYPES, REFUSED_PHOTO } from "./photo-types";
import {
  deleteMedia,
  saveMedia,
  type PhotoStore,
  type SaveMediaInput,
} from "./uploads";

type Db = PhotoStore["db"];

// An album name is only ever a database value, never part of a file path.
// Slashes are refused all the same, and "diary" is the diary's own folder.
const albumName = z
  .string()
  .transform((name) => name.normalize("NFC").replace(/\s+/g, " ").trim())
  .pipe(
    z
      .string()
      .max(48, "Keep the album name to 48 characters.")
      .regex(
        /^(?!\.)[^/\\\p{Cc}]*$/u,
        "An album name cannot contain slashes or start with a dot.",
      )
      .refine(
        (name) => name.toLowerCase() !== "diary",
        "The name diary is kept for your diary. Pick another album name.",
      ),
  );

const caption = z
  .string()
  .trim()
  .max(200, "Keep the caption to 200 characters.");
const description = z
  .string()
  // A multipart upload sends line breaks as two characters.
  .overwrite((text) => text.replace(/\r\n/g, "\n"))
  .trim()
  .max(2000, "Keep the description to 2000 characters.");
const NEEDS_CAPTION = "Add a caption.";

const newPhoto = z.object({
  id: diaryId.optional(),
  album: albumName.default(""),
  caption: caption.default("").refine((text) => text !== "", NEEDS_CAPTION),
  description: description.default(""),
});

const photoEdit = z.object({
  id: diaryId,
  album: albumName,
  caption,
  description,
});

const photoRemoval = z.object({
  id: diaryId,
  // The number of diary entries named in the warning she confirmed.
  uses: z.number().int().min(0),
});

const messages = (error: z.ZodError) => error.issues.map((i) => i.message);

/** Gallery albums only, in alphabetical order. */
export async function listAlbums(db: Db) {
  const rows = await db
    .selectDistinct({ name: media.folder })
    .from(media)
    .where(notDiaryPhoto);
  return rows
    .flatMap((row) => (row.name ? [row.name] : []))
    .sort((a, b) => a.localeCompare(b));
}

// "stardew" joins an existing "Stardew" instead of making a second album.
async function matchAlbum(db: Db, name: string) {
  if (!name) return null;
  const same = (await listAlbums(db)).find(
    (album) => album.toLowerCase() === name.toLowerCase(),
  );
  return same ?? name;
}

const newestFirst = [desc(media.createdAt), desc(media.id)];

/** Every picture in the library, diary pictures included. */
export const listPhotos = (db: Db) =>
  db
    .select()
    .from(media)
    .orderBy(...newestFirst);

export const getPhoto = (db: Db, id: string) =>
  db.query.media.findFirst({ where: eq(media.id, id) });

/** What visitors may see, or null while the gallery is hidden. */
export async function listGallery(db: Db) {
  const section = await db.query.sections.findFirst({
    where: and(eq(sections.kind, "gallery"), eq(sections.published, true)),
    orderBy: asc(sections.createdAt),
  });
  if (!section) return null;
  const photos = await db
    .select({
      id: media.id,
      album: media.folder,
      caption: media.caption,
      description: media.description,
      altText: media.altText,
      width: media.width,
      height: media.height,
      variants: media.variants,
    })
    .from(media)
    .where(notDiaryPhoto)
    .orderBy(...newestFirst);
  return { section, photos };
}

export async function diaryUses(db: Db, mediaId: string) {
  const [row] = await db
    .select({ uses: count() })
    .from(entryMedia)
    .innerJoin(entries, eq(entryMedia.entryId, entries.id))
    .innerJoin(sections, eq(entries.sectionId, sections.id))
    .where(and(eq(entryMedia.mediaId, mediaId), eq(sections.kind, "diary")));
  return row!.uses;
}

/**
 * Checks and stores one uploaded file. `fields` come from the upload form: a
 * diary picture sends `folder: "diary"`, a gallery picture sends its details.
 */
export async function addPhoto(
  store: PhotoStore,
  buffer: Buffer,
  fields: Record<string, unknown>,
  uploadedById: string | null = null,
): Promise<{ id: string } | { error: string }> {
  const detected = await fileTypeFromBuffer(buffer);
  // The content decides the type, not the name or what the browser claims.
  if (!detected || !Object.hasOwn(PHOTO_TYPES, detected.mime)) {
    return { error: REFUSED_PHOTO };
  }
  const file = { buffer, mime: detected.mime, uploadedById };
  let details: SaveMediaInput;

  if (fields.folder === "diary") {
    details = { ...file, folder: "diary" };
  } else {
    const parsed = newPhoto.safeParse(fields);
    if (!parsed.success) return { error: messages(parsed.error).join(" ") };
    const { id, album, caption, description } = parsed.data;
    details = {
      ...file,
      id,
      caption,
      description: description || null,
      folder: await matchAlbum(store.db, album),
    };
  }
  return { id: (await saveMedia(store, details)).id };
}

/** Returns messages when nothing was saved. */
export async function updatePhoto(db: Db, input: unknown): Promise<string[]> {
  const parsed = photoEdit.safeParse(input);
  if (!parsed.success) return messages(parsed.error);
  const { id, album, caption, description } = parsed.data;

  const photo = await getPhoto(db, id);
  if (!photo) return ["That picture is no longer in your library."];
  // Diary pictures never move into an album, so they stay out of the gallery.
  const isDiary = photo.folder === "diary";
  if (!isDiary && !caption) return [NEEDS_CAPTION];

  await db
    .update(media)
    .set({
      caption: caption || null,
      description: description || null,
      folder: isDiary ? "diary" : await matchAlbum(db, album),
    })
    .where(eq(media.id, id));
  return [];
}

/**
 * Deletes only when the warning she saw is still right, so a picture a diary
 * entry uses never goes without her being told.
 */
export async function deletePhoto(
  store: PhotoStore,
  input: unknown,
): Promise<string[]> {
  const parsed = photoRemoval.safeParse(input);
  if (!parsed.success) return ["That picture could not be found."];
  const { id, uses } = parsed.data;

  if ((await diaryUses(store.db, id)) !== uses) {
    return [
      "Your diary changed since this page was opened. Read the warning again before deleting.",
    ];
  }
  await deleteMedia(store, id);
  return [];
}
