import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { openDatabase } from "./open";
import { entries, entryMedia, media, sections } from "./schema";

test("migrates a new database, reads rows back and cascades deletes", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-db-"));
  const db = openDatabase(path.join(dir, "data", "test.db"));
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    const before = Date.now();

    const [section] = await db
      .insert(sections)
      .values({ slug: "poems", title: "Poems" })
      .returning();
    const [entry] = await db
      .insert(entries)
      .values({ sectionId: section!.id })
      .returning();
    const variants = { thumb: "t", sm: "s", md: "m", lg: "l" };
    const [photo] = await db
      .insert(media)
      .values({
        filename: "a.webp",
        mime: "image/webp",
        width: 1,
        height: 1,
        bytes: 1,
        variants,
      })
      .returning();
    await db
      .insert(entryMedia)
      .values({ entryId: entry!.id, mediaId: photo!.id });

    assert.equal(section!.published, true);
    assert.equal(entry!.publishedAt, null);
    assert.ok(Math.abs(section!.createdAt.getTime() - before) < 60_000);
    assert.deepEqual((await db.query.media.findFirst())?.variants, variants);

    // The count used by the admin page list.
    const [counted] = await db
      .select({
        entries: db.$count(entries, eq(entries.sectionId, sections.id)),
      })
      .from(sections);
    assert.equal(counted!.entries, 1);

    await db.delete(sections).where(eq(sections.id, section!.id));
    assert.equal(await db.$count(entries), 0);
    assert.equal(await db.$count(entryMedia), 0);
    assert.equal(await db.$count(media), 1);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
