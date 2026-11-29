import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";

import { compare } from "bcryptjs";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { openDatabase } from "./db/open";
import { users } from "./db/schema";
import { changePassword, sessionIsCurrent } from "./password";

test("a password change ends every earlier session", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "littlerahbit-password-"));
  const db = openDatabase(path.join(dir, "test.db"));
  try {
    migrate(db, { migrationsFolder: "./drizzle" });
    const [user] = await db
      .insert(users)
      .values({ email: "owner@example.com", passwordHash: "old" })
      .returning();
    const { id, passwordVersion } = user!;
    assert.equal(await sessionIsCurrent(db, id, passwordVersion), true);
    // A session from before versions were stored in it.
    assert.equal(await sessionIsCurrent(db, id, undefined), false);

    await changePassword(db, id, "a new long password");

    assert.equal(await sessionIsCurrent(db, id, passwordVersion), false);
    assert.equal(await sessionIsCurrent(db, id, passwordVersion + 1), true);
    const changed = await db.query.users.findFirst();
    assert.ok(await compare("a new long password", changed!.passwordHash!));

    await db.delete(users);
    assert.equal(await sessionIsCurrent(db, id, passwordVersion + 1), false);
    assert.equal(await sessionIsCurrent(db, "nobody", undefined), false);
  } finally {
    db.$client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
