import { compare, hash } from "bcryptjs";
import { asc, eq, sql } from "drizzle-orm";

import type { openDatabase } from "./db/open";
import { users } from "./db/schema";

type Db = ReturnType<typeof openDatabase>;

/** The site has one account: the oldest admin. */
export const findAdmin = (db: Db) =>
  db.query.users.findFirst({
    where: eq(users.role, "admin"),
    orderBy: asc(users.createdAt),
  });

// Compared against when there is no account, so both cases take the same time.
let decoyHash: Promise<string> | undefined;

/** The admin account if this is its password, otherwise null. */
export async function checkAdminPassword(db: Db, password: string) {
  const admin = await findAdmin(db);
  const ok = await compare(
    password,
    admin?.passwordHash ??
      (await (decoyHash ??= hash(crypto.randomUUID(), 12))),
  );
  return ok && admin?.passwordHash ? admin : null;
}

export async function changePassword(db: Db, userId: string, password: string) {
  await db
    .update(users)
    .set({
      passwordHash: await hash(password, 12),
      passwordVersion: sql`${users.passwordVersion} + 1`,
    })
    .where(eq(users.id, userId));
}

/** False when the account is gone or its password changed after sign-in. */
export async function sessionIsCurrent(
  db: Db,
  userId: unknown,
  passwordVersion: unknown,
) {
  if (typeof userId !== "string") return false;
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    columns: { passwordVersion: true },
  });
  return !!user && user.passwordVersion === passwordVersion;
}
