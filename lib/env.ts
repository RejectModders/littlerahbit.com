/**
 * Centralized, silent env loader.
 *
 * - During `next dev` / `next build` / `next start` (and RSC at runtime), Next.js
 *   already loads .env / .env.local automatically. We don't load again.
 * - During CLI scripts run via `tsx` (db:migrate, db:seed, hash-password),
 *   Next.js is not in the loop — so we load once, silently, then freeze.
 *
 * Importing this module is the single source of truth for env in scripts.
 */
import { config } from "dotenv";

if (!process.env.__LITTLERAHBIT_ENV_LOADED) {
  // Only load from disk when NOT running inside Next.js (which sets
  // NEXT_RUNTIME). This avoids the 15× "injected env" log spam during builds.
  if (!process.env.NEXT_RUNTIME) {
    config({ path: ".env.local", quiet: true });
    config({ path: ".env", quiet: true });
  }
  process.env.__LITTLERAHBIT_ENV_LOADED = "1";
}
