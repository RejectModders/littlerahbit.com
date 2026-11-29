import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import type { openDatabase } from "./db/open";
import { wishlistItems } from "./db/schema";
import { diaryId } from "./diary";
import {
  allInFolder,
  MISSING_PICTURE,
  PICTURE_COLUMNS,
  sameName,
  tidyName,
  words,
} from "./fields";
import { WISHLIST_FOLDER } from "./photo-types";

type Db = ReturnType<typeof openDatabase>;

const wishInput = z.object({
  id: diaryId,
  title: words(100, "the title").min(1, "Add a title."),
  description: words(2000, "the description").default(""),
  price: words(40, "the price").default(""),
  category: z
    .string()
    .transform(tidyName)
    .pipe(z.string().max(48, "Keep the category to 48 characters."))
    .default(""),
  purchased: z.boolean().default(false),
  mediaId: diaryId.nullable().default(null),
});

const withPicture = { media: { columns: PICTURE_COLUMNS } } as const;

/** Still wanted first, then the newest first. */
export const listWishes = (db: Db) =>
  db.query.wishlistItems.findMany({
    orderBy: [
      asc(wishlistItems.purchased),
      desc(wishlistItems.createdAt),
      desc(wishlistItems.id),
    ],
    with: withPicture,
  });

export const getWish = (db: Db, id: string) =>
  db.query.wishlistItems.findFirst({
    where: eq(wishlistItems.id, id),
    with: withPicture,
  });

/** Categories in use, in alphabetical order. */
export const categoriesOf = (wishes: { category: string }[]) =>
  [...new Set(wishes.flatMap((w) => (w.category ? [w.category] : [])))].sort(
    (a, b) => a.localeCompare(b),
  );

/** One group per category, with the uncategorised wishes last. */
export function groupWishes<T extends { category: string }>(wishes: T[]) {
  const names = categoriesOf(wishes);
  if (wishes.some((w) => !w.category)) names.push("");
  return names.map((category) => ({
    category,
    wishes: wishes.filter((w) => w.category === category),
  }));
}

/**
 * Creates the item, or updates it when the id exists, so saving twice after a
 * lost connection does not make two. Returns messages when nothing was saved.
 */
export async function saveWish(db: Db, input: unknown): Promise<string[]> {
  const parsed = wishInput.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => i.message);
  const { id, mediaId } = parsed.data;
  // Only wishlist pictures, so a diary picture can never surface here.
  if (!(await allInFolder(db, mediaId ? [mediaId] : [], WISHLIST_FOLDER))) {
    return [MISSING_PICTURE];
  }
  const others = (await listWishes(db)).filter((w) => w.id !== id);
  const row = {
    ...parsed.data,
    category: sameName(categoriesOf(others), parsed.data.category),
    updatedAt: new Date(),
  };
  await db
    .insert(wishlistItems)
    .values(row)
    .onConflictDoUpdate({ target: wishlistItems.id, set: row });
  return [];
}

/** Removes an item. Its picture stays in the photo library. */
export async function deleteWish(db: Db, id: string) {
  const rows = await db
    .delete(wishlistItems)
    .where(eq(wishlistItems.id, id))
    .returning({ id: wishlistItems.id });
  return rows.length > 0;
}
