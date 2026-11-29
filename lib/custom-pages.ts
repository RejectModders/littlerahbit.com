import { asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import type { openDatabase } from "./db/open";
import { entries, entryMedia, sections } from "./db/schema";
import { diaryId } from "./diary";
import {
  allInFolder,
  messages,
  MISSING_PICTURE,
  PICTURE_COLUMNS,
  words,
} from "./fields";
import { findPage } from "./pages";
import { PAGE_FOLDER } from "./photo-types";

type Db = ReturnType<typeof openDatabase>;

// Addresses the site already answers, so no page of hers can take them.
const RESERVED = new Set([
  "admin",
  "api",
  "uploads",
  "about-me",
  "diary",
  "gallery",
  "people",
  "pets",
  "socials",
  "wishlist",
]);

/** Built from the title, so she never has to type an address. */
export function pageAddress(title: string) {
  const address = title
    .normalize("NFKD")
    .replace(/\p{M}|['’]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 60)
    .replace(/^-+|-+$/g, "");
  return address || "page";
}

/** A page she made, as opposed to the diary or one on the menu. */
export const isCustomPage = (page: { slug: string; kind: string }) =>
  page.kind !== "diary" && !RESERVED.has(page.slug);

export async function listCustomPages(
  db: Db,
  { publicOnly = false }: { publicOnly?: boolean } = {},
) {
  const pages = await db.query.sections.findMany({
    where: publicOnly ? eq(sections.published, true) : undefined,
    orderBy: [asc(sections.sortOrder), asc(sections.createdAt)],
  });
  return pages.filter(isCustomPage);
}

/** Null unless the address is one of her own pages and it is showing. */
export async function publicCustomPage(db: Db, slug: string) {
  const page = await findPage(db, slug);
  return page?.published && isCustomPage(page) ? page : null;
}

/** Everything on a page, in the order visitors see it. */
export const listPageEntries = (db: Db, page: { id: string; slug: string }) =>
  db.query.entries.findMany({
    where: eq(entries.sectionId, page.id),
    orderBy: (entry) =>
      // The notes under the photos have their own order. Other pages show the
      // newest first.
      page.slug === "gallery"
        ? [asc(entry.sortOrder), desc(entry.createdAt)]
        : [desc(sql`coalesce(${entry.publishedAt}, ${entry.createdAt})`)],
    with: {
      media: {
        orderBy: asc(entryMedia.sortOrder),
        with: { media: { columns: PICTURE_COLUMNS } },
      },
    },
  });

const NOT_A_PLACE = "use a whole number for the place in the list.";

// An emptied box keeps the place it had, rather than counting as zero.
const place = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce.number(NOT_A_PLACE).int(NOT_A_PLACE).optional(),
);

const pageInput = z.object({
  id: diaryId,
  title: words(200, "the page name").min(1, "give your page a name."),
  subtitle: words(300, "the small line").default(""),
  description: words(5000, "the introduction").default(""),
  published: z.boolean().default(true),
  sortOrder: place,
});

/**
 * Creates the page, or updates it when the id exists, so saving twice after a
 * lost connection does not make two. The address and kind are set once and
 * never change, so links keep working. Returns messages when nothing was saved.
 */
export async function savePage(db: Db, input: unknown): Promise<string[]> {
  const parsed = pageInput.safeParse(input);
  if (!parsed.success) return messages(parsed.error);
  const { id, title, subtitle, description, published, sortOrder } =
    parsed.data;
  const values = {
    title,
    subtitle: subtitle || null,
    description: description || null,
    published,
    updatedAt: new Date(),
  };

  const all = await db.query.sections.findMany();
  if (all.some((page) => page.id === id)) {
    await db
      .update(sections)
      .set({ ...values, sortOrder })
      .where(eq(sections.id, id));
    return [];
  }

  const address = pageAddress(title);
  if (RESERVED.has(address)) {
    return [
      "that name already belongs to another part of your site. give this page a different one.",
    ];
  }
  const taken = new Set(all.map((page) => page.slug));
  let slug = address;
  for (let n = 2; taken.has(slug); n++) slug = `${address}-${n}`;

  await db.insert(sections).values({
    id,
    slug,
    kind: "custom",
    sortOrder: Math.max(0, ...all.map((page) => page.sortOrder)) + 1,
    ...values,
  });
  return [];
}

/** Only her own pages can be deleted. Pages on the menu can only be hidden. */
export async function deletePage(db: Db, id: string) {
  const page = await db.query.sections.findFirst({
    where: eq(sections.id, id),
  });
  if (!page || !isCustomPage(page)) return false;
  await db.delete(sections).where(eq(sections.id, id));
  return true;
}

const entryInput = z.object({
  id: diaryId,
  sectionId: diaryId,
  title: words(200, "the title").default(""),
  // Not trimmed: the text is shown exactly as it was typed.
  body: z
    .string()
    .max(50_000, "that is too long for one part. split it in two.")
    .default(""),
  date: z.union([z.literal(""), z.iso.date()], "pick a real date.").default(""),
  sortOrder: place,
  mediaIds: z.array(diaryId).max(30, "use up to 30 pictures here.").default([]),
});

/**
 * Creates or updates one part of a page. Returns messages when nothing was
 * saved.
 */
export async function savePageEntry(db: Db, input: unknown): Promise<string[]> {
  const parsed = entryInput.safeParse(input);
  if (!parsed.success) return messages(parsed.error);
  const { id, sectionId, title, body, date, sortOrder } = parsed.data;
  const mediaIds = [...new Set(parsed.data.mediaIds)];
  if (!title && !body.trim() && mediaIds.length === 0) {
    return ["write something or add a picture first."];
  }

  const page = await db.query.sections.findFirst({
    where: eq(sections.id, sectionId),
  });
  // Diary entries have their own editor and rules.
  if (!page || page.kind === "diary") return ["that page could not be found."];
  const onPage = await db.query.entries.findMany({
    where: eq(entries.sectionId, sectionId),
  });
  const existing = await db.query.entries.findFirst({
    where: eq(entries.id, id),
  });
  if (existing && existing.sectionId !== sectionId) {
    return ["that belongs to another page."];
  }
  // Older parts can hold gallery pictures, which stay editable. Anything newly
  // added must be a page picture, so a diary picture can never surface here.
  const attached = existing
    ? await db.query.entryMedia.findMany({
        where: eq(entryMedia.entryId, id),
      })
    : [];
  const added = mediaIds.filter(
    (mediaId) => !attached.some((row) => row.mediaId === mediaId),
  );
  if (!(await allInFolder(db, added, PAGE_FOLDER))) {
    return [MISSING_PICTURE];
  }

  db.transaction((tx) => {
    const values = {
      title: title || null,
      body,
      publishedAt: date ? new Date(`${date}T00:00:00Z`) : null,
      sortOrder:
        sortOrder ??
        existing?.sortOrder ??
        Math.max(0, ...onPage.map((entry) => entry.sortOrder)) + 1,
      updatedAt: new Date(),
    };
    tx.insert(entries)
      .values({ id, sectionId, ...values })
      .onConflictDoUpdate({ target: entries.id, set: values })
      .run();
    tx.delete(entryMedia).where(eq(entryMedia.entryId, id)).run();
    if (mediaIds.length > 0) {
      tx.insert(entryMedia)
        .values(
          mediaIds.map((mediaId, order) => ({
            entryId: id,
            mediaId,
            sortOrder: order,
          })),
        )
        .run();
    }
  });
  return [];
}

/** Returns the page it was on, or nothing if there was no such part. */
export async function deletePageEntry(db: Db, id: string) {
  const entry = await db.query.entries.findFirst({
    where: eq(entries.id, id),
    with: { section: true },
  });
  if (!entry || entry.section.kind === "diary") return undefined;
  await db.delete(entries).where(eq(entries.id, id));
  return entry.sectionId;
}
