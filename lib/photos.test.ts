import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import sharp from "sharp";

import { openDatabase } from "./db/open";
import { media, sections } from "./db/schema";
import { saveDiaryEntry } from "./diary";
import {
  addPhoto,
  deletePhoto,
  getPhoto,
  listAlbums,
  listGallery,
  photoUses,
  updatePhoto,
} from "./photos";
import { REFUSED_PHOTO } from "./photo-types";

const files = async (dir: string) =>
  (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);

test("photo files, albums, the public gallery, editing and deleting", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-photos-"));
  const db = openDatabase(path.join(dir, "data", "test.db"));
  const store = {
    db,
    publicDir: path.join(dir, "public"),
    originalsDir: path.join(dir, "data", "originals"),
  };
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    const jpeg = await sharp({
      create: { width: 40, height: 20, channels: 3, background: "#6b4c9a" },
    })
      .withExif({ IFD0: { Copyright: "secret place" } })
      .jpeg()
      .toBuffer();
    const add = async (fields: Record<string, unknown>, buffer = jpeg) => {
      const result = await addPhoto(store, buffer, fields);
      assert.ok("id" in result, JSON.stringify(result));
      return result.id;
    };

    const fields = {
      id: "one",
      album: " Stardew   Valley ",
      caption: "Farm",
      description: "First\r\nSecond",
    };
    assert.equal(await add(fields), "one");
    // A repeated upload returns the first copy and writes nothing new.
    assert.equal(await add(fields), "one");
    assert.equal(await db.$count(media), 1);
    assert.equal((await files(store.publicDir)).length, 4);

    const one = (await getPhoto(db, "one"))!;
    assert.equal(one.description, "First\nSecond");
    assert.deepEqual([one.width, one.height], [40, 20]);
    const [original] = await files(store.originalsDir);
    assert.equal(original, one.filename);
    const kept = await readFile(path.join(store.originalsDir, original!));
    assert.ok(kept.equals(jpeg), "the original is unchanged");
    for (const url of Object.values(one.variants)) {
      const copy = await readFile(path.join(store.publicDir, url));
      assert.equal((await sharp(copy).metadata()).exif, undefined);
    }

    // The same album, however it is typed.
    await add({ id: "two", album: "stardew valley" });
    assert.equal((await getPhoto(db, "two"))!.caption, null);
    assert.deepEqual(await listAlbums(db), ["Stardew Valley"]);

    for (const bad of [
      { album: "Diary " },
      { album: "../secrets" },
      { album: "a\\b" },
      { album: ".." },
      { album: "x".repeat(49) },
      { caption: "x".repeat(201) },
      { id: "../one" },
    ]) {
      const result = await addPhoto(store, jpeg, { caption: "c", ...bad });
      assert.ok("error" in result, JSON.stringify(bad));
    }
    assert.deepEqual(
      await addPhoto(store, Buffer.from("<svg></svg>"), { caption: "c" }),
      { error: REFUSED_PHOTO },
    );
    // A damaged picture leaves no files and no row behind.
    await assert.rejects(
      addPhoto(store, jpeg.subarray(0, 200), { caption: "c" }),
    );
    assert.equal(await db.$count(media), 2);
    assert.equal((await files(store.originalsDir)).length, 2);
    assert.equal((await files(store.publicDir)).length, 8);

    const diaryPhoto = await add({ folder: "diary" });
    const [gallery] = await db
      .insert(sections)
      .values({ slug: "gallery", title: "game photos", kind: "gallery" })
      .returning();
    const visible = (await listGallery(db))!.photos;
    assert.deepEqual(visible.map((p) => p.id).sort(), ["one", "two"]);
    assert.ok(visible.every((p) => !("filename" in p)));

    const edit = {
      id: "two",
      album: "Hades",
      caption: "Boss",
      description: "",
    };
    assert.deepEqual(await updatePhoto(db, edit), []);
    assert.equal((await getPhoto(db, "two"))!.folder, "Hades");
    assert.deepEqual(await updatePhoto(db, { ...edit, caption: "  " }), []);
    assert.equal((await getPhoto(db, "two"))!.caption, null);
    assert.equal(
      (await updatePhoto(db, { ...edit, album: "diary" })).length,
      1,
    );
    // A diary picture keeps its folder, whatever is sent.
    assert.deepEqual(await updatePhoto(db, { ...edit, id: diaryPhoto }), []);
    assert.equal((await getPhoto(db, diaryPhoto))!.folder, "diary");

    await db
      .update(sections)
      .set({ published: false })
      .where(eq(sections.id, gallery!.id));
    assert.equal(await listGallery(db), null);

    for (const id of ["first", "second"]) {
      const entry = { id, date: "2026-01-02", title: id, body: "words" };
      assert.deepEqual(
        await saveDiaryEntry(db, { ...entry, mediaIds: [diaryPhoto] }),
        [],
      );
    }
    const uses = { diary: 2, pages: 0, profiles: 0, wishlist: 0 };
    assert.deepEqual(await photoUses(db, diaryPhoto), uses);
    // Without the right warning nothing is deleted.
    const unwarned = { id: diaryPhoto, uses: { ...uses, diary: 0 } };
    assert.equal((await deletePhoto(store, unwarned)).length, 1);
    assert.ok(await getPhoto(db, diaryPhoto));
    assert.deepEqual(await deletePhoto(store, { id: diaryPhoto, uses }), []);
    const unused = { diary: 0, pages: 0, profiles: 0, wishlist: 0 };
    for (const id of ["one", "two"]) {
      assert.deepEqual(await deletePhoto(store, { id, uses: unused }), []);
    }
    assert.equal(await db.$count(media), 0);
    assert.deepEqual(await files(store.originalsDir), []);
    assert.deepEqual(await files(store.publicDir), []);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
