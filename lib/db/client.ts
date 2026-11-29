import "@/lib/env";
import { databasePath, openDatabase } from "./open";
import * as schema from "./schema";

type Db = ReturnType<typeof openDatabase>;

// Single connection, reused across hot reloads in dev.
const globalForDb = globalThis as unknown as { db: Db | undefined };

// Opened on first use: `next build` workers import this module together, and
// opening the file in each of them can fail with "database is locked".
export const db = new Proxy({} as Db, {
  get: (_, key) =>
    Reflect.get((globalForDb.db ??= openDatabase(databasePath())), key),
});
export { schema };
