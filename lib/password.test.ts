import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { hash } from "bcryptjs";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { openDatabase } from "./db/open";
import { users } from "./db/schema";
import {
  changePassword,
  checkAdminPassword,
  sessionIsCurrent,
} from "./password";

test("the password alone signs in, and a change ends old sessions", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-password-"));
  const db = openDatabase(path.join(dir, "test.db"));
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    assert.equal(await checkAdminPassword(db, "the first password"), null);
    // A real address, as accounts made by the earlier seed have.
    const [user] = await db
      .insert(users)
      .values({
        email: "owner@example.com",
        passwordHash: await hash("the first password", 4),
      })
      .returning();
    const { id, passwordVersion } = user!;
    assert.equal((await checkAdminPassword(db, "the first password"))?.id, id);
    assert.equal(await checkAdminPassword(db, "a wrong password"), null);

    assert.equal(await sessionIsCurrent(db, id, passwordVersion), true);
    // A session from before versions were stored in it.
    assert.equal(await sessionIsCurrent(db, id, undefined), false);

    await changePassword(db, id, "a new long password");

    assert.equal(await sessionIsCurrent(db, id, passwordVersion), false);
    assert.equal(await sessionIsCurrent(db, id, passwordVersion + 1), true);
    assert.equal(await checkAdminPassword(db, "the first password"), null);
    assert.ok(await checkAdminPassword(db, "a new long password"));

    await db.delete(users);
    assert.equal(await sessionIsCurrent(db, id, passwordVersion + 1), false);
    assert.equal(await sessionIsCurrent(db, "nobody", undefined), false);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
