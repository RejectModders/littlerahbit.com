import { eq } from "drizzle-orm";

import type { openDatabase } from "./db/open";
import { sections, siteConfig } from "./db/schema";

type Db = ReturnType<typeof openDatabase>;

/** The page record that names or hides a built-in page, if there is one. */
export const findPage = (db: Db, slug: string) =>
  db.query.sections.findFirst({ where: eq(sections.slug, slug) });

/** Null while the page is hidden from visitors. */
export async function publicPage(db: Db, slug: string) {
  const section = await findPage(db, slug);
  return section && !section.published ? null : { section };
}

export async function readConfig(db: Db, key: string) {
  const row = await db.query.siteConfig.findFirst({
    where: eq(siteConfig.key, key),
  });
  return row?.value;
}

export async function writeConfig(db: Db, key: string, value: unknown) {
  const row = { key, value, updatedAt: new Date() };
  await db
    .insert(siteConfig)
    .values(row)
    .onConflictDoUpdate({ target: siteConfig.key, set: row });
}
