import { and, asc, desc, eq } from "drizzle-orm";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";

import {
  entries,
  entryMedia,
  media,
  profileMedia,
  sections,
  wishlistItems,
} from "./db/schema";
import { diaryId, galleryPhoto } from "./diary";
import { messages, sameName, tidyName } from "./fields";
import { ownFolder, PHOTO_TYPES, REFUSED_PHOTO } from "./photo-types";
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
  .transform(tidyName)
  .pipe(
    z
      .string()
      .max(48, "keep the album name to 48 characters.")
      .regex(
        /^(?!\.)[^/\\\p{Cc}]*$/u,
        "an album name cannot contain slashes or start with a dot.",
      )
      .refine(
        (name) => name.toLowerCase() !== "diary",
        "the name diary is kept for your diary. pick another album name.",
      ),
  );

const caption = z
  .string()
  .trim()
  .max(200, "keep the caption to 200 characters.");
const description = z
  .string()
  // A multipart upload sends line breaks as two characters.
  .overwrite((text) => text.replace(/\r\n/g, "\n"))
  .trim()
  .max(2000, "keep the description to 2000 characters.");
const NEEDS_CAPTION = "add a caption.";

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
  // The numbers named in the warning she confirmed.
  uses: z.object({
    diary: z.number().int().min(0),
    pages: z.number().int().min(0),
    profiles: z.number().int().min(0),
    wishlist: z.number().int().min(0),
  }),
});

/** Gallery albums only, in alphabetical order. */
export async function listAlbums(db: Db) {
  const rows = await db
    .selectDistinct({ name: media.folder })
    .from(media)
    .where(galleryPhoto);
  return rows
    .flatMap((row) => (row.name ? [row.name] : []))
    .sort((a, b) => a.localeCompare(b));
}

async function matchAlbum(db: Db, name: string) {
  if (!name) return null;
  return sameName(await listAlbums(db), name);
}

const newestFirst = [desc(media.createdAt), desc(media.id)];

/** Every picture in the library, whichever page it was uploaded for. */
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
    .where(galleryPhoto)
    .orderBy(...newestFirst);
  return { section, photos };
}

/** How many places show a picture, by kind. */
export async function photoUses(db: Db, mediaId: string) {
  const shownIn = await db
    .select({ kind: sections.kind })
    .from(entryMedia)
    .innerJoin(entries, eq(entryMedia.entryId, entries.id))
    .innerJoin(sections, eq(entries.sectionId, sections.id))
    .where(eq(entryMedia.mediaId, mediaId));
  const diary = shownIn.filter((row) => row.kind === "diary").length;
  const profiles = await db.$count(
    profileMedia,
    eq(profileMedia.mediaId, mediaId),
  );
  const wishlist = await db.$count(
    wishlistItems,
    eq(wishlistItems.mediaId, mediaId),
  );
  return { diary, pages: shownIn.length - diary, profiles, wishlist };
}

/**
 * Checks and stores one uploaded file. `fields` come from the upload form: a
 * picture for one page names its folder, a gallery picture sends its details.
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

  if (ownFolder(fields.folder)) {
    const id = diaryId.optional().safeParse(fields.id);
    if (!id.success) return { error: "that upload could not be read." };
    details = { ...file, id: id.data, folder: fields.folder };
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
  if (!photo) return ["that picture is no longer in your library."];
  // These never move into an album, so they stay out of the gallery.
  const kept = ownFolder(photo.folder) ? photo.folder : null;
  if (!kept && !caption) return [NEEDS_CAPTION];

  await db
    .update(media)
    .set({
      caption: caption || null,
      description: description || null,
      folder: kept ?? (await matchAlbum(db, album)),
    })
    .where(eq(media.id, id));
  return [];
}

/**
 * Deletes only when the warning she saw is still right, so a picture that is in
 * use never goes without her being told.
 */
export async function deletePhoto(
  store: PhotoStore,
  input: unknown,
): Promise<string[]> {
  const parsed = photoRemoval.safeParse(input);
  if (!parsed.success) return ["that picture could not be found."];
  const { id, uses } = parsed.data;

  const now = await photoUses(store.db, id);
  if (
    now.diary !== uses.diary ||
    now.pages !== uses.pages ||
    now.profiles !== uses.profiles ||
    now.wishlist !== uses.wishlist
  ) {
    return [
      "where this picture is used changed since this page was opened. read the warning again before deleting.",
    ];
  }
  await deleteMedia(store, id);
  return [];
}
