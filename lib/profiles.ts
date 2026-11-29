import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import type { openDatabase } from "./db/open";
import { profileMedia, profiles } from "./db/schema";
import { diaryId } from "./diary";
import {
  allInFolder,
  list,
  MISSING_PICTURE,
  PICTURE_COLUMNS,
  words,
} from "./fields";
import { findPage } from "./pages";
import { PROFILE_FOLDER } from "./photo-types";
import { RELATIONS, type ProfileKind } from "./profile-types";

type Db = ReturnType<typeof openDatabase>;

const day = z.union([z.literal(""), z.iso.date()], "Pick a real date.");

const profileInput = z.object({
  id: diaryId,
  kind: z.enum(["person", "pet"]),
  name: words(100, "the name").min(1, "Add a name."),
  relation: z.enum(RELATIONS).nullable().default(null),
  birthday: day.default(""),
  description: words(5000, "the description").default(""),
  memories: list(2000, "memory"),
  traits: list(60, "trait"),
  facts: list(500, "fun fact"),
  dates: z
    .array(z.object({ label: words(100, "each date name"), date: day }))
    .max(30, "Use up to 30 special dates.")
    .default([])
    .transform((rows) => rows.filter((row) => row.label || row.date))
    .refine(
      (rows) => rows.every((row) => row.label && row.date),
      "Give every special date both a name and a day.",
    ),
  mediaIds: z.array(diaryId).max(30, "Use up to 30 pictures per profile."),
});

const withPictures = {
  media: {
    orderBy: asc(profileMedia.sortOrder),
    with: { media: { columns: PICTURE_COLUMNS } },
  },
} as const;

/** In the order they were added. */
export const listProfiles = (db: Db, kind: ProfileKind) =>
  db.query.profiles.findMany({
    where: eq(profiles.kind, kind),
    orderBy: [asc(profiles.createdAt), asc(profiles.id)],
    with: withPictures,
  });

export const getProfile = (db: Db, kind: ProfileKind, id: string) =>
  db.query.profiles.findFirst({
    where: and(eq(profiles.id, id), eq(profiles.kind, kind)),
    with: withPictures,
  });

/** The page record that names or hides the pets page. People have none. */
export const findProfileSection = async (db: Db, kind: ProfileKind) =>
  kind === "pet" ? findPage(db, "pets") : undefined;

/** What visitors may see, or null while the page is hidden. */
export async function listPublicProfiles(db: Db, kind: ProfileKind) {
  const section = await findProfileSection(db, kind);
  if (section && !section.published) return null;
  return { section, list: await listProfiles(db, kind) };
}

/**
 * Creates the profile, or updates it when the id exists, so saving twice after a
 * lost connection does not make two. Returns messages when nothing was saved.
 */
export async function saveProfile(db: Db, input: unknown): Promise<string[]> {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => i.message);
  const { mediaIds: picked, ...values } = parsed.data;
  const { id, kind } = values;
  const mediaIds = [...new Set(picked)];

  const existing = await db.query.profiles.findFirst({
    where: eq(profiles.id, id),
  });
  if (existing && existing.kind !== kind) {
    return ["That profile belongs to the other page."];
  }
  // Only profile pictures, so a diary picture can never surface here.
  if (!(await allInFolder(db, mediaIds, PROFILE_FOLDER))) {
    return [MISSING_PICTURE];
  }

  db.transaction((tx) => {
    const row = { ...values, updatedAt: new Date() };
    tx.insert(profiles)
      .values(row)
      .onConflictDoUpdate({ target: profiles.id, set: row })
      .run();
    tx.delete(profileMedia).where(eq(profileMedia.profileId, id)).run();
    if (mediaIds.length > 0) {
      tx.insert(profileMedia)
        .values(
          mediaIds.map((mediaId, sortOrder) => ({
            profileId: id,
            mediaId,
            sortOrder,
          })),
        )
        .run();
    }
  });
  return [];
}

/** Removes a profile and its picture links. The photos themselves stay. */
export async function deleteProfile(db: Db, id: string) {
  const [row] = await db
    .delete(profiles)
    .where(eq(profiles.id, id))
    .returning({ kind: profiles.kind });
  return row?.kind;
}
