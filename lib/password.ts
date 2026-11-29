import { hash } from "bcryptjs";
import { eq, sql } from "drizzle-orm";

import type { openDatabase } from "./db/open";
import { users } from "./db/schema";

type Db = ReturnType<typeof openDatabase>;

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
