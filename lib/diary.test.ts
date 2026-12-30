import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { openDatabase } from "./db/open";
import { entries, entryMedia, media, sections } from "./db/schema";
import {
  deleteDiaryEntry,
  ensureDiary,
  getDiaryEntry,
  listDiary,
  saveDiaryEntry,
} from "./diary";

test("diary ordering, hidden entries, pictures and deletion", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-diary-"));
  const db = openDatabase(path.join(dir, "test.db"));
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    assert.deepEqual(await listDiary(db), []);

    // A hand-made page on the same address does not become the diary.
    const [other] = await db
      .insert(sections)
      .values({ slug: "diary", title: "Mine" })
      .returning();
    const diary = await ensureDiary(db);
    assert.notEqual(diary.id, other!.id);
    assert.equal((await ensureDiary(db)).id, diary.id);

    const [photo] = await db
      .insert(media)
      .values({
        filename: "a.webp",
        mime: "image/webp",
        width: 1,
        height: 1,
        bytes: 1,
        variants: { thumb: "t", sm: "s", md: "m", lg: "l" },
      })
      .returning();
    const entry = {
      id: "old",
      date: "2026-01-02",
      title: "Old",
      body: "one\ntwo",
      mediaIds: [photo!.id],
    };

    assert.deepEqual(await saveDiaryEntry(db, entry), []);
    assert.deepEqual(
      await saveDiaryEntry(db, {
        ...entry,
        id: "new",
        date: "2026-03-04",
        title: "New",
      }),
      [],
    );
    // Saving the same id again updates it instead of adding another.
    assert.deepEqual(await saveDiaryEntry(db, entry), []);

    for (const bad of [
      { date: "2026-02-30" },
      { title: "  " },
      { body: " \n " },
      { mediaIds: ["missing"] },
    ]) {
      const errors = await saveDiaryEntry(db, { ...entry, ...bad });
      assert.equal(errors.length, 1, JSON.stringify(bad));
    }
    const saved = await getDiaryEntry(db, "old");
    assert.equal(saved!.body, "one\ntwo");
    assert.equal(saved!.media[0]!.media.id, photo!.id);

    await db.insert(entries).values([
      { id: "hidden", sectionId: diary.id, title: "Draft" },
      { id: "elsewhere", sectionId: other!.id, publishedAt: new Date() },
    ]);
    const publicIds = async () =>
      (await listDiary(db, { publicOnly: true })).map((e) => e.id);
    assert.deepEqual(await publicIds(), ["new", "old"]);
    assert.equal((await listDiary(db)).length, 3);
    assert.equal(await getDiaryEntry(db, "elsewhere"), undefined);
    assert.equal(
      (await saveDiaryEntry(db, { ...entry, id: "elsewhere" })).length,
      1,
    );

    await db
      .update(sections)
      .set({ published: false })
      .where(eq(sections.id, diary.id));
    assert.deepEqual(await publicIds(), []);

    await deleteDiaryEntry(db, "elsewhere");
    await deleteDiaryEntry(db, "old");
    assert.equal(await db.$count(entries), 3);
    assert.equal(await db.$count(entryMedia), 1);
    assert.equal(await db.$count(media), 1);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("drafts stay hidden until they are published, and can be taken down", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-draft-"));
  const db = openDatabase(path.join(dir, "test.db"));
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    const entry = {
      id: "wip",
      date: "2026-05-06",
      title: "",
      body: "half a thought",
      mediaIds: [],
    };
    const publicIds = async () =>
      (await listDiary(db, { publicOnly: true })).map((e) => e.id);

    // A draft needs no title, but not an empty page either.
    assert.deepEqual(await saveDiaryEntry(db, entry, { draft: true }), []);
    assert.equal(
      (await saveDiaryEntry(db, { ...entry, body: " " }, { draft: true }))
        .length,
      1,
    );
    assert.equal(
      (await saveDiaryEntry(db, { ...entry, body: "" }, { draft: true }))
        .length,
      1,
    );
    assert.deepEqual(
      await saveDiaryEntry(
        db,
        { ...entry, id: "titled", title: "just a title", body: "" },
        { draft: true },
      ),
      [],
    );
    // A cleared date box does not stop a draft.
    assert.deepEqual(
      await saveDiaryEntry(
        db,
        { ...entry, id: "nodate", date: "" },
        { draft: true },
      ),
      [],
    );
    assert.deepEqual(await publicIds(), []);
    assert.equal((await getDiaryEntry(db, "wip"))!.publishedAt, null);
    // It remembers the day she picked, if she picked one.
    assert.equal((await getDiaryEntry(db, "wip"))!.draftDate, "2026-05-06");
    assert.equal((await getDiaryEntry(db, "nodate"))!.draftDate, null);
    for (const date of [null, "2026-02-30"]) {
      const odd = { ...entry, id: "nodate", date };
      assert.deepEqual(await saveDiaryEntry(db, odd, { draft: true }), []);
      assert.equal((await getDiaryEntry(db, "nodate"))!.draftDate, null);
    }

    // Publishing needs the full entry, and keeps the same id.
    assert.equal((await saveDiaryEntry(db, entry)).length, 1);
    assert.deepEqual(await saveDiaryEntry(db, { ...entry, title: "Done" }), []);
    assert.deepEqual(await publicIds(), ["wip"]);
    assert.equal((await getDiaryEntry(db, "wip"))!.draftDate, null);
    assert.equal(await db.$count(entries, eq(entries.id, "wip")), 1);

    // Saving it as a draft again takes it down.
    assert.deepEqual(await saveDiaryEntry(db, entry, { draft: true }), []);
    assert.deepEqual(await publicIds(), []);
    assert.equal((await getDiaryEntry(db, "wip"))!.draftDate, "2026-05-06");
    assert.equal((await listDiary(db)).length, 3);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
