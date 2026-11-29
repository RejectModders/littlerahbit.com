import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import sharp from "sharp";

import {
  deletePage,
  deletePageEntry,
  listCustomPages,
  listPageEntries,
  pageAddress,
  publicCustomPage,
  savePage,
  savePageEntry,
} from "./custom-pages";
import { openDatabase } from "./db/open";
import { entries, entryMedia, media, sections } from "./db/schema";
import { ensureDiary, saveDiaryEntry } from "./diary";
import { PAGE_FOLDER } from "./photo-types";
import { addPhoto, listGallery, photoUses } from "./photos";

test("addresses are built from the title", () => {
  for (const [title, address] of [
    ["My Favourite Things", "my-favourite-things"],
    ["  Spooky   SEASON!! ", "spooky-season"],
    ["Café & crêpes", "cafe-crepes"],
    ["mum's recipes", "mums-recipes"],
    ["a/b\\c?d#e", "a-b-c-d-e"],
    ["../..", "page"],
    ["♡", "page"],
    [`${"a".repeat(59)} b`, "a".repeat(59)],
  ]) {
    assert.equal(pageAddress(title!), address, title);
  }
});

test("her own pages: saving, showing, hiding and deleting", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-custom-"));
  const db = openDatabase(path.join(dir, "data", "test.db"));
  const store = {
    db,
    publicDir: path.join(dir, "public"),
    originalsDir: path.join(dir, "data", "originals"),
  };
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    // An older page, as an earlier seed made it, is an ordinary page now.
    await db.insert(sections).values([
      { id: "menu", slug: "pets", title: "pets", kind: "pets" },
      { id: "old", slug: "poems", title: "Poems", kind: "poems" },
      { id: "photos", slug: "gallery", title: "photos", kind: "gallery" },
    ]);
    const diary = await ensureDiary(db);

    const page = { id: "mine", title: "  My Hobbies " };
    assert.deepEqual(await savePage(db, page), []);
    // Saving again updates it, and a new name keeps the address.
    assert.deepEqual(
      await savePage(db, { ...page, title: "Things I Like" }),
      [],
    );
    assert.deepEqual(
      await savePage(db, { id: "twin", title: "my hobbies" }),
      [],
    );
    const found = await publicCustomPage(db, "my-hobbies");
    assert.equal(found!.title, "Things I Like");
    assert.equal(found!.kind, "custom");
    // An emptied place box leaves the page where it was.
    const emptied = { ...page, title: found!.title, sortOrder: "" };
    assert.deepEqual(await savePage(db, emptied), []);
    assert.equal(
      (await publicCustomPage(db, "my-hobbies"))!.sortOrder,
      found!.sortOrder,
    );
    assert.equal((await publicCustomPage(db, "my-hobbies-2"))!.id, "twin");

    for (const title of ["Pets", "Admin", "about me", "API", "Diary"]) {
      const errors = await savePage(db, { id: "no", title });
      assert.equal(errors.length, 1, title);
    }
    // Every problem is reported at once.
    const errors = await savePage(db, {
      id: "no",
      title: " ",
      subtitle: "x".repeat(301),
      sortOrder: "1.5",
    });
    assert.equal(errors.length, 3, errors.join(" "));
    assert.ok(errors.every((message) => message === message.toLowerCase()));
    assert.equal((await savePage(db, "nonsense")).length, 1);

    for (const slug of ["pets", "gallery", diary.slug, "nowhere"]) {
      assert.equal(await publicCustomPage(db, slug), null, slug);
    }
    assert.ok(await publicCustomPage(db, "poems"));

    const jpeg = await sharp({
      create: { width: 4, height: 2, channels: 3, background: "#6b4c9a" },
    })
      .jpeg()
      .toBuffer();
    const add = async (folder: string) => {
      const result = await addPhoto(store, jpeg, { folder });
      assert.ok("id" in result, JSON.stringify(result));
      return result.id;
    };
    const picture = await add(PAGE_FOLDER);
    assert.deepEqual((await listGallery(db))!.photos, []);

    const part = { id: "part", sectionId: "mine", mediaIds: [picture] };
    assert.deepEqual(await savePageEntry(db, part), []);
    assert.deepEqual(
      await savePageEntry(db, { ...part, body: "  hi\nthere " }),
      [],
    );
    assert.equal(await db.$count(entries), 1);
    const [saved] = await listPageEntries(db, found!);
    assert.equal(saved!.body, "  hi\nthere ");
    assert.equal(saved!.media[0]!.media.id, picture);
    assert.equal((await photoUses(db, picture)).pages, 1);
    assert.equal(await db.$count(media), 1);

    await saveDiaryEntry(db, {
      id: "secret",
      date: "2026-01-02",
      title: "secret",
      body: "secret",
      mediaIds: [],
    });
    for (const bad of [
      { body: " ", mediaIds: [] },
      { date: "2026-02-30" },
      { sectionId: diary.id },
      { sectionId: "missing" },
      { id: "secret" },
      { sectionId: "twin" },
      { mediaIds: [await add("diary")] },
    ]) {
      const refused = await savePageEntry(db, { ...part, ...bad });
      assert.equal(refused.length, 1, JSON.stringify(bad));
    }
    assert.equal(await deletePageEntry(db, "secret"), undefined);

    // A picture an older part already holds does not block editing it.
    const older = await addPhoto(store, jpeg, { caption: "from the gallery" });
    assert.ok("id" in older);
    await db.insert(entryMedia).values({ entryId: "part", mediaId: older.id });
    const kept = { ...part, mediaIds: [picture, older.id] };
    assert.deepEqual(await savePageEntry(db, kept), []);

    await savePage(db, { id: "mine", title: "hidden", published: false });
    assert.equal(await publicCustomPage(db, "my-hobbies"), null);
    const shown = await listCustomPages(db, { publicOnly: true });
    assert.deepEqual(
      shown.map((p) => p.id),
      ["old", "twin"],
    );

    for (const id of ["menu", "photos", diary.id, "missing"]) {
      assert.equal(await deletePage(db, id), false, id);
    }
    assert.equal(await deletePage(db, "mine"), true);
    assert.equal(await db.$count(entries, eq(entries.sectionId, "mine")), 0);
    // The picture stays in the library.
    assert.equal(await db.$count(media, eq(media.id, picture)), 1);
    assert.equal(await deletePage(db, "old"), true);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
