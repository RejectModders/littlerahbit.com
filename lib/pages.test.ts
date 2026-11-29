import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import sharp from "sharp";

import { getAbout, saveAbout } from "./about";
import { openDatabase } from "./db/open";
import { sections } from "./db/schema";
import { webLink } from "./fields";
import { publicPage, writeConfig } from "./pages";
import { PROFILE_FOLDER, uploadLimit, WISHLIST_FOLDER } from "./photo-types";
import { addPhoto, deletePhoto, listGallery, photoUses } from "./photos";
import { listSocials, saveSocials } from "./socials";
import {
  deleteWish,
  getWish,
  groupWishes,
  listWishes,
  saveWish,
} from "./wishlist";

test("an upload limit that makes no sense falls back to 15 mb", () => {
  for (const setting of [undefined, "", "0", "-1", "15mb", "Infinity"]) {
    assert.equal(uploadLimit(setting), 15 * 1024 * 1024, String(setting));
  }
  assert.equal(uploadLimit("1024"), 1024);
});

test("about me, social links, the wishlist and hidden pages", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-pages-"));
  const db = openDatabase(path.join(dir, "data", "test.db"));
  const store = {
    db,
    publicDir: path.join(dir, "public"),
    originalsDir: path.join(dir, "data", "originals"),
  };
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    await db.insert(sections).values([
      { slug: "gallery", title: "game photos", kind: "gallery" },
      {
        slug: "about-me",
        title: "About me",
        kind: "about",
        description: "Hello there.",
      },
    ]);

    // The page record's text is the introduction until the first save.
    assert.equal((await getAbout(db)).intro, "Hello there.");
    assert.deepEqual(
      await saveAbout(db, { intro: "", games: [" Chess ", " "] }),
      [],
    );
    const about = await getAbout(db);
    assert.deepEqual([about.intro, about.games], ["", ["Chess"]]);
    assert.equal((await saveAbout(db, { facts: ["x".repeat(501)] })).length, 1);
    assert.equal((await saveAbout(db, "nonsense")).length, 1);

    for (const bad of [
      "javascript:alert(1)",
      " JavaScript:alert(1)",
      "data:text/html,hi",
      "mailto:someone@example.test",
      "file:///etc/passwd",
      "//example.test",
      "example.test",
      "https://",
    ]) {
      assert.equal(webLink(bad), null, bad);
      const account = { platform: "other", name: "", url: bad };
      assert.equal((await saveSocials(db, [account])).length, 1, bad);
    }
    const good = {
      platform: "twitch",
      name: "bun",
      url: " HTTPS://Example.test/bun ",
    };
    const blank = { platform: "instagram", name: "", url: "" };
    assert.deepEqual(await saveSocials(db, [good, blank]), []);
    const kept = { ...good, url: "https://example.test/bun" };
    assert.deepEqual(await listSocials(db), [kept]);
    assert.equal(
      (await saveSocials(db, [{ ...good, platform: "myspace" }])).length,
      1,
    );
    // A bad link that reached the database some other way is still left out.
    await writeConfig(db, "socials", [
      { ...good, url: "javascript:alert(1)" },
      kept,
    ]);
    assert.deepEqual(await listSocials(db), [kept]);
    assert.deepEqual(await saveSocials(db, []), []);
    assert.deepEqual(await listSocials(db), []);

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
    const picture = await add(WISHLIST_FOLDER);
    assert.deepEqual((await listGallery(db))!.photos, []);

    const wish = {
      id: "lamp",
      title: "Moon lamp",
      category: " Cosy  things ",
      mediaId: picture,
    };
    assert.deepEqual(await saveWish(db, wish), []);
    assert.deepEqual(await saveWish(db, { ...wish, purchased: true }), []);
    for (const bad of [
      { id: "../lamp" },
      { title: " " },
      { price: "x".repeat(41) },
      { purchased: "yes" },
      { mediaId: "missing" },
      { mediaId: await add("diary") },
      { mediaId: await add(PROFILE_FOLDER) },
    ]) {
      const errors = await saveWish(db, { ...wish, ...bad });
      assert.equal(errors.length, 1, JSON.stringify(bad));
    }
    assert.deepEqual(
      await saveWish(db, { id: "tea", title: "Tea", category: "cosy things" }),
      [],
    );
    assert.deepEqual(await saveWish(db, { id: "pen", title: "Pen" }), []);
    const wishes = await listWishes(db);
    assert.equal(wishes.length, 3);
    // Bought things go last, and one spelling names the category.
    assert.equal(wishes.at(-1)!.id, "lamp");
    assert.deepEqual(
      groupWishes(wishes).map((g) => [g.category, g.wishes.length]),
      [
        ["Cosy things", 2],
        ["", 1],
      ],
    );
    assert.ok(!("filename" in (await getWish(db, "lamp"))!.media!));

    for (const slug of ["about-me", "socials", "wishlist"]) {
      assert.ok(await publicPage(db, slug), slug);
    }
    await db
      .update(sections)
      .set({ published: false })
      .where(eq(sections.slug, "about-me"));
    assert.equal(await publicPage(db, "about-me"), null);

    const uses = { diary: 0, pages: 0, profiles: 0, wishlist: 1 };
    assert.deepEqual(await photoUses(db, picture), uses);
    const unwarned = { id: picture, uses: { ...uses, wishlist: 0 } };
    assert.equal((await deletePhoto(store, unwarned)).length, 1);
    assert.deepEqual(await deletePhoto(store, { id: picture, uses }), []);
    // The wish stays, without its picture.
    assert.equal((await getWish(db, "lamp"))!.media, null);

    assert.equal(await deleteWish(db, "lamp"), true);
    assert.equal(await deleteWish(db, "lamp"), false);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
