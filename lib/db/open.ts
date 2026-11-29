import { mkdirSync } from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

import * as schema from "./schema";

export const databasePath = () =>
  // A blank name would open a temporary database that vanishes on restart.
  process.env.DATABASE_PATH?.trim() || "data/littlerahbit.db";

export function openDatabase(file: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  // `timeout` is SQLite's busy timeout.
  const sqlite = new Database(file, { timeout: 5000 });
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite, { schema });
}
