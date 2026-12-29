import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { GET } from "../app/llms.txt/route";
import { db, schema } from "./db/client";
import { siteUrl } from "./utils";

const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-llms-"));
process.env.DATABASE_PATH = path.join(dir, "test.db");
after(() => {
  db.$client.close();
  rmSync(dir, { recursive: true, force: true });
});

test("llms.txt lists the shown pages and nothing written in the admin", async () => {
  migrate(db, { migrationsFolder: "./drizzle" });
  await db.insert(schema.sections).values([
    { slug: "gallery", title: "robin's photos", kind: "gallery" },
    { slug: "about-me", title: "robin", kind: "about", description: "robin" },
    { slug: "pets", title: "pets", published: false },
    { slug: "robin", title: "robin" },
  ]);

  const res = await GET();
  assert.match(res.headers.get("content-type")!, /^text\/plain/);
  const text = await res.text();
  assert.match(text, /^# \S+\n\n> .+\n\n## pages\n\n- \[home\]/);
  const paths = [...text.matchAll(/^- \[[^\]]+\]\((\S+)\): \S/gm)].map(
    ([, url]) => url.slice(siteUrl.length),
  );
  assert.deepEqual(paths, [
    "/",
    "/diary",
    "/gallery",
    "/people",
    "/about-me",
    "/socials",
    "/wishlist",
  ]);
  assert.doesNotMatch(text, /robin/);
});
