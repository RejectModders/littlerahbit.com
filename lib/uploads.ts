import { promises as fs } from "node:fs";
import path from "node:path";

import sharp from "sharp";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { media } from "@/lib/db/schema";

const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");
const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);
const VARIANT_SIZES = {
  thumb: 320,
  sm: 640,
  md: 1024,
  lg: 1920,
} as const;

type Variants = Record<keyof typeof VARIANT_SIZES, string>;

export type SaveMediaInput = {
  buffer: Buffer;
  mime: string;
  originalName: string;
  altText?: string | null;
  caption?: string | null;
  folder?: string | null;
  uploadedById?: string | null;
};

export type SaveMediaResult = {
  id: string;
  filename: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  altText: string | null;
  caption: string | null;
  folder: string | null;
  variants: Variants;
};

function safeBaseName(original: string): string {
  const ext = path
    .extname(original)
    .toLowerCase()
    .replace(/[^.a-z0-9]/g, "");
  return ext;
}

function randomId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/**
 * Validates, re-encodes, and writes an image to /public/uploads/YYYY/MM/<id>-<variant>.webp.
 * Inserts a media row and returns the persisted record.
 *
 * The caller must have already verified the upload is authenticated.
 */
export async function saveMedia({
  buffer,
  mime,
  originalName,
  altText = null,
  caption = null,
  folder = null,
  uploadedById = null,
}: SaveMediaInput): Promise<SaveMediaResult> {
  if (!ALLOWED_MIMES.has(mime)) {
    throw new Error(`Unsupported file type: ${mime}`);
  }

  const ext = safeBaseName(originalName) || ".webp";
  const baseId = randomId();
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const dir = path.join(UPLOAD_ROOT, year, month);
  await fs.mkdir(dir, { recursive: true });

  const baseFilename = `${baseId}`;
  const variants: Variants = {
    thumb: "",
    sm: "",
    md: "",
    lg: "",
  };

  let primaryWidth = 0;
  let primaryHeight = 0;
  let totalBytes = 0;

  for (const [key, width] of Object.entries(VARIANT_SIZES) as [
    keyof typeof VARIANT_SIZES,
    number,
  ][]) {
    const targetPath = path.join(dir, `${baseFilename}-${key}.webp`);
    // The pixel cap fits a 64 MP phone photo and stops huge images filling memory.
    const pipeline = sharp(buffer, {
      failOn: "error",
      limitInputPixels: 70_000_000,
    })
      .rotate()
      .resize({
        width,
        withoutEnlargement: true,
        fit: "inside",
      })
      .webp({ quality: 82, effort: 4 });

    const info = await pipeline.toFile(targetPath);
    const stat = await fs.stat(targetPath);
    totalBytes += stat.size;
    if (key === "lg" || (key === "md" && !primaryWidth)) {
      primaryWidth = info.width;
      primaryHeight = info.height;
    }
    variants[key] = `/uploads/${year}/${month}/${baseFilename}-${key}.webp`;
  }

  const finalFilename = `${baseFilename}${ext}`;

  const [row] = await db
    .insert(media)
    .values({
      filename: finalFilename,
      mime: "image/webp",
      width: primaryWidth,
      height: primaryHeight,
      bytes: totalBytes,
      altText,
      caption,
      folder,
      variants,
      uploadedById,
    })
    .returning();

  return {
    id: row!.id,
    filename: row!.filename,
    mime: row!.mime,
    width: row!.width,
    height: row!.height,
    bytes: row!.bytes,
    altText: row!.altText,
    caption: row!.caption,
    folder: row!.folder,
    variants: row!.variants as Variants,
  };
}

/** Best-effort delete of variants from disk and the DB. */
export async function deleteMedia(mediaId: string): Promise<void> {
  const row = await db.query.media.findFirst({
    where: (m, { eq }) => eq(m.id, mediaId),
  });
  if (!row) return;

  const variants = row.variants as Variants;
  for (const url of Object.values(variants)) {
    if (!url) continue;
    const local = path.join(process.cwd(), "public", url.replace(/^\//, ""));
    await fs.rm(local, { force: true });
  }
  await db.delete(media).where(eq(media.id, mediaId));
}
