import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";

import type { openDatabase } from "./db/open";
import { media } from "./db/schema";

type Db = ReturnType<typeof openDatabase>;

export const words = (max: number, what: string) =>
  z
    .string()
    // Line breaks are stored the same way, whatever the phone sends.
    .overwrite((text) => text.replace(/\r\n/g, "\n"))
    .trim()
    .max(max, `keep ${what} to ${max} characters.`);

// Rows left blank are dropped, so an unused one never blocks saving.
export const list = (max: number, what: string) =>
  z
    .array(words(max, `each ${what}`))
    .max(30, "use up to 30 of each kind of note.")
    .default([])
    .transform((rows) => rows.filter(Boolean));

/** Each problem once, in the site's lowercase. */
export const messages = (error: z.ZodError) => [
  ...new Set(error.issues.map((issue) => issue.message.toLowerCase())),
];

/** A short name on one line, such as an album or a category. */
export const tidyName = (name: string) =>
  name.normalize("NFC").replace(/\s+/g, " ").trim();

/** The spelling already in use, so "stardew" joins an existing "Stardew". */
export const sameName = (names: string[], name: string) =>
  names.find((other) => other.toLowerCase() === name.toLowerCase()) ?? name;

/** The address in a safe form, or null unless it is an ordinary web link. */
export function webLink(value: string) {
  const text = value.trim();
  if (!/^https?:\/\//i.test(text) || !URL.canParse(text)) return null;
  return new URL(text).href;
}

// Only what a page shows, so file details stay on the server.
export const PICTURE_COLUMNS = {
  id: true,
  altText: true,
  caption: true,
  width: true,
  height: true,
  variants: true,
} as const;

export const MISSING_PICTURE =
  "one of the pictures is no longer in your photo library. remove it and save again.";

/** Whether every id is a picture that was uploaded for this kind of page. */
export const allInFolder = async (db: Db, ids: string[], folder: string) =>
  ids.length === 0 ||
  (await db.$count(
    media,
    and(inArray(media.id, ids), eq(media.folder, folder)),
  )) === ids.length;
