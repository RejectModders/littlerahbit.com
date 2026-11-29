import { promises as fs } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { eq } from "drizzle-orm";

import { databasePath, type openDatabase } from "./db/open";
import { media, type Media } from "./db/schema";
import { PHOTO_TYPES } from "./photo-types";

const VARIANT_SIZES = {
  thumb: 320,
  sm: 640,
  md: 1024,
  lg: 1920,
} as const;

type Variants = Record<keyof typeof VARIANT_SIZES, string>;

export type PhotoStore = {
  db: ReturnType<typeof openDatabase>;
  publicDir: string;
  originalsDir: string;
};

export const photoStore = (db: PhotoStore["db"]): PhotoStore => ({
  db,
  publicDir: path.join(process.cwd(), "public"),
  // Beside the database and never under public/: originals carry location data.
  originalsDir: path.join(path.dirname(databasePath()), "originals"),
});

const originalPath = (store: PhotoStore, filename: string) =>
  path.join(store.originalsDir, path.basename(filename));

export type SaveMediaInput = {
  /** Saving the same id again returns the first copy. */
  id?: string;
  buffer: Buffer;
  mime: string;
  caption?: string | null;
  description?: string | null;
  folder?: string | null;
  uploadedById?: string | null;
};

function randomId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

const removeFiles = (files: string[]) =>
  Promise.all(files.map((file) => fs.rm(file, { force: true })));

/**
 * Keeps the uploaded file unchanged in the originals folder, writes resized
 * WebP copies (without metadata) to public/uploads/YYYY/MM and inserts a media
 * row.
 *
 * The caller must have already verified the upload is authenticated.
 */
export async function saveMedia(
  store: PhotoStore,
  {
    id = crypto.randomUUID(),
    buffer,
    mime,
    caption = null,
    description = null,
    folder = null,
    uploadedById = null,
  }: SaveMediaInput,
): Promise<Media> {
  const find = () =>
    store.db.query.media.findFirst({ where: eq(media.id, id) });
  const existing = await find();
  if (existing) return existing;

  const ext = PHOTO_TYPES[mime];
  if (!ext) throw new Error(`Unsupported file type: ${mime}`);

  const baseId = randomId();
  const filename = `${baseId}${ext}`;
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const dir = path.join(store.publicDir, "uploads", year, month);

  const variants: Variants = { thumb: "", sm: "", md: "", lg: "" };
  const written: string[] = [];

  try {
    await fs.mkdir(dir, { recursive: true });
    await fs.mkdir(store.originalsDir, { recursive: true });
    const original = originalPath(store, filename);
    written.push(original);
    await fs.writeFile(original, buffer);

    let primaryWidth = 0;
    let primaryHeight = 0;
    let totalBytes = 0;

    for (const [key, width] of Object.entries(VARIANT_SIZES) as [
      keyof typeof VARIANT_SIZES,
      number,
    ][]) {
      const targetPath = path.join(dir, `${baseId}-${key}.webp`);
      written.push(targetPath);
      // The pixel cap fits a 64 MP phone photo and stops huge images filling memory.
      const info = await sharp(buffer, {
        failOn: "error",
        limitInputPixels: 70_000_000,
      })
        .rotate()
        .resize({ width, withoutEnlargement: true, fit: "inside" })
        .webp({ quality: 82, effort: 4 })
        .toFile(targetPath);
      totalBytes += info.size;
      if (key === "lg" || (key === "md" && !primaryWidth)) {
        primaryWidth = info.width;
        primaryHeight = info.height;
      }
      variants[key] = `/uploads/${year}/${month}/${baseId}-${key}.webp`;
    }

    const [row] = await store.db
      .insert(media)
      .values({
        id,
        filename,
        mime: "image/webp",
        width: primaryWidth,
        height: primaryHeight,
        bytes: totalBytes,
        caption,
        description,
        folder,
        variants,
        uploadedById,
      })
      .onConflictDoNothing()
      .returning();
    if (row) return row;

    // Another request with the same id finished first.
    await removeFiles(written);
    return (await find())!;
  } catch (err) {
    await removeFiles(written);
    throw err;
  }
}

/** Removes the original, the resized copies and the row. */
export async function deleteMedia(
  store: PhotoStore,
  mediaId: string,
): Promise<void> {
  const row = await store.db.query.media.findFirst({
    where: eq(media.id, mediaId),
  });
  if (!row) return;

  // Files first: if one cannot be removed, the row stays and she can retry.
  await removeFiles([
    originalPath(store, row.filename),
    ...Object.values(row.variants)
      .filter(Boolean)
      .map((url) => path.join(store.publicDir, url)),
  ]);
  await store.db.delete(media).where(eq(media.id, mediaId));
}
