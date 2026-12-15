import { execFileSync } from "node:child_process";

/**
 * Applies the migrations in drizzle/ and, while there is no account, creates
 * the admin sign-in: the `db:migrate` and `db:seed --first-run` steps of
 * scripts/start-panel.sh, run the same way, so every startup line gets them.
 * Throws when either fails. A failed migration leaves the database as it was,
 * since drizzle applies the pending ones in one transaction.
 */
export function prepareDatabase() {
  for (const script of [
    ["lib/db/migrate.ts"],
    ["lib/db/seed.ts", "--first-run"],
  ]) {
    execFileSync(process.execPath, ["--import", "tsx", ...script], {
      stdio: "inherit",
    });
  }
}
