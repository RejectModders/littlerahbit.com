import "@/lib/env";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { databasePath, openDatabase } from "./open";

const db = openDatabase(databasePath());

// Drizzle migrates inside one transaction, where a migration cannot switch this
// off itself, and rebuilding a table would then cascade-delete its child rows.
db.$client.pragma("foreign_keys = OFF");

console.log("Running migrations…");
migrate(db, { migrationsFolder: "./drizzle" });
console.log("Migrations complete.");
db.$client.close();
