import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import sharp from "sharp";

import { openDatabase } from "./db/open";
import { media, profileMedia, sections } from "./db/schema";
import { hiddenPaths } from "./pages";
import { PROFILE_FOLDER } from "./photo-types";
import {
  addPhoto,
  deletePhoto,
  getPhoto,
  listAlbums,
  listGallery,
  photoUses,
  updatePhoto,
} from "./photos";
import {
  deleteProfile,
  ensurePeoplePage,
  getProfile,
  listPublicProfiles,
  saveProfile,
} from "./profiles";

test("profiles, their pictures, validation, hiding and deletion", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-profiles-"));
  const db = openDatabase(path.join(dir, "data", "test.db"));
  const store = {
    db,
    publicDir: path.join(dir, "public"),
    originalsDir: path.join(dir, "data", "originals"),
  };
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    const jpeg = await sharp({
      create: { width: 4, height: 2, channels: 3, background: "#6b4c9a" },
    })
      .jpeg()
      .toBuffer();
    const add = async (fields: Record<string, unknown>) => {
      const result = await addPhoto(store, jpeg, fields);
      assert.ok("id" in result, JSON.stringify(result));
      return result.id;
    };
    const first = await add({ id: "first", folder: PROFILE_FOLDER });
    // A repeated upload returns the first copy.
    await add({ id: "first", folder: PROFILE_FOLDER });
    const second = await add({ id: "second", folder: PROFILE_FOLDER });
    const diaryPhoto = await add({ folder: "diary" });
    assert.equal(await db.$count(media), 3);

    const pet = {
      id: "bun",
      kind: "pet",
      name: " Biscuit ",
      birthday: "2020-02-29",
      traits: ["sleepy", "  "],
      mediaIds: [second, first],
    };
    assert.deepEqual(await saveProfile(db, pet), []);
    // Saving the same id again updates it instead of adding another.
    assert.deepEqual(await saveProfile(db, pet), []);
    for (const bad of [
      { id: "../bun" },
      { kind: "plant" },
      { name: " " },
      { relation: "boss" },
      { birthday: "2021-02-29" },
      { memories: ["x".repeat(2001)] },
      { dates: [{ label: "Met", date: "" }] },
      { mediaIds: ["missing"] },
      { mediaIds: [diaryPhoto] },
      { kind: "person" },
    ]) {
      const errors = await saveProfile(db, { ...pet, ...bad });
      assert.equal(errors.length, 1, JSON.stringify(bad));
    }

    const saved = (await getProfile(db, "pet", "bun"))!;
    assert.equal(saved.name, "Biscuit");
    assert.deepEqual(saved.traits, ["sleepy"]);
    // The first picture is the main one, and file details stay behind.
    assert.deepEqual(
      saved.media.map((m) => m.media.id),
      [second, first],
    );
    assert.ok(!("filename" in saved.media[0]!.media));
    assert.equal(await getProfile(db, "person", "bun"), undefined);

    await db.insert(sections).values([
      { slug: "gallery", title: "game photos", kind: "gallery" },
      { slug: "pets", title: "Pets", kind: "pets" },
    ]);
    assert.deepEqual((await listGallery(db))!.photos, []);
    assert.deepEqual(await listAlbums(db), []);
    // Editing a profile picture never moves it into the gallery.
    const edit = { id: first, album: "Cats", caption: "", description: "" };
    assert.deepEqual(await updatePhoto(db, edit), []);
    assert.equal((await getPhoto(db, first))!.folder, PROFILE_FOLDER);

    assert.equal((await listPublicProfiles(db, "pet"))!.list.length, 1);
    await db
      .update(sections)
      .set({ published: false })
      .where(eq(sections.slug, "pets"));
    assert.equal(await listPublicProfiles(db, "pet"), null);
    assert.deepEqual((await listPublicProfiles(db, "person"))!.list, []);
    assert.deepEqual(await hiddenPaths(db), ["/pets"]);
    // The people page gets one record, however often it is asked for.
    await ensurePeoplePage(db);
    await ensurePeoplePage(db);
    assert.ok(await listPublicProfiles(db, "person"));
    await db
      .update(sections)
      .set({ published: false })
      .where(eq(sections.slug, "people"));
    assert.equal(await listPublicProfiles(db, "person"), null);
    assert.deepEqual((await hiddenPaths(db)).sort(), ["/people", "/pets"]);

    const uses = { diary: 0, pages: 0, profiles: 1, wishlist: 0 };
    assert.deepEqual(await photoUses(db, first), uses);
    const unwarned = { id: first, uses: { ...uses, profiles: 0, wishlist: 0 } };
    assert.equal((await deletePhoto(store, unwarned)).length, 1);
    assert.deepEqual(await deletePhoto(store, { id: first, uses }), []);
    assert.equal(await db.$count(profileMedia), 1);

    assert.equal(await deleteProfile(db, "bun"), "pet");
    assert.equal(await db.$count(profileMedia), 0);
    assert.equal(await db.$count(media), 2);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
