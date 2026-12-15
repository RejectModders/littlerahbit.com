import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

import Database from "better-sqlite3";

import { prepareDatabase } from "./prepare";

let dir = "";
const saved = { ...process.env };
before(() => {
  dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-prepare-"));
  // The scripts read no .env file, so only what the test sets counts.
  process.env.__LITTLERAHBIT_ENV_LOADED = "1";
});
after(() => {
  process.env = saved;
  rmSync(dir, { recursive: true, force: true });
});

const tables = (file: string) => {
  const sqlite = new Database(file, { readonly: true });
  try {
    return sqlite
      .prepare("select name from sqlite_master where type = 'table'")
      .pluck()
      .all() as string[];
  } finally {
    sqlite.close();
  }
};

test("migrates a new database and creates the admin once, then changes nothing", () => {
  const file = path.join(dir, "new", "site.db");
  process.env.DATABASE_PATH = file;
  process.env.ADMIN_PASSWORD = "a test password, long enough";
  prepareDatabase();
  prepareDatabase();
  const sqlite = new Database(file, { readonly: true });
  try {
    const admins = sqlite
      .prepare("select count(*) from users where role = 'admin'")
      .pluck()
      .get();
    assert.equal(admins, 1);
  } finally {
    sqlite.close();
  }
});

test("a first start without ADMIN_PASSWORD stops", () => {
  process.env.DATABASE_PATH = path.join(dir, "no-password", "site.db");
  delete process.env.ADMIN_PASSWORD;
  assert.throws(() => prepareDatabase());
});

test("a migration that fails leaves the database as it was", () => {
  const file = path.join(dir, "clash.db");
  process.env.DATABASE_PATH = file;
  // A table the first migration creates is already there, so it fails partway.
  const sqlite = new Database(file);
  sqlite.exec(
    "create table media (id text); insert into media values ('kept')",
  );
  sqlite.close();
  process.env.ADMIN_PASSWORD = "a test password, long enough";
  assert.throws(() => prepareDatabase());
  assert.deepEqual(
    tables(file).filter((name) => !name.startsWith("__drizzle")),
    ["media"],
  );
  const check = new Database(file, { readonly: true });
  try {
    assert.equal(check.prepare("select id from media").pluck().get(), "kept");
  } finally {
    check.close();
  }
});
