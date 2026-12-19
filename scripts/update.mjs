// node scripts/update.mjs, at the head of the startup line:
//
//   node scripts/update.mjs ; node node_modules/next/dist/bin/next start -H 0.0.0.0 -p ${SERVER_PORT}
//
// Before the site starts, installs GitHub's latest release if it passes every
// check: a vX.Y.Z tag newer than the version running and not failed before,
// signed with the owner's key (checked here, not only by GitHub) with the
// commit's tree in its signed text, on main, a download whose files are that
// tree, and a lockfile with no high or critical advisory. Then it swaps the
// files, installs the packages with pnpm, builds and removes the dev packages.
// A failed build, a kill halfway, or three quick starts within 15 minutes of
// an install put the old version back. It exits with code 0 whatever happens
// here, and the `;` in the startup line starts the site even if node itself
// fails. The database is migrated by the site as it starts (instrumentation.ts).
// See docs/README.md.
//
// This file only loads the updater in scripts/update/ and runs it. Keep it
// that small and keep what it calls (readSettings, run, releaseSource,
// readReleaseKey) the same from release to release: it is also how a start
// runs the copy saved in .update/previous when the files in scripts/update/
// are half swapped.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
let hide = (/** @type {string} */ text) => text;
/** @param {unknown} error */
const message = (error) =>
  hide(error instanceof Error ? error.message : String(error)).replaceAll(
    /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu,
    " ",
  );

/** The updater in dir, imported here rather than at the top, so a damaged or half-written one is caught below. @param {string} dir */
async function load(dir) {
  const from = (/** @type {string} */ name) =>
    import(pathToFileURL(join(dir, name)).href);
  const [{ releaseSource }, { readSettings, run }, { readReleaseKey }] =
    await Promise.all([from("github.mjs"), from("run.mjs"), from("tag.mjs")]);
  return {
    releaseSource,
    readSettings,
    run,
    key: readReleaseKey(join(dir, "release-key.pem")),
  };
}

try {
  let updater;
  try {
    updater = await load(join(root, "scripts", "update"));
  } catch (error) {
    // A kill while the updater's own files were being replaced can leave new and
    // old ones that do not load together. The whole copy saved before the swap
    // does, and it puts the old release back.
    // Only then: after a good install .update/previous holds an older updater, which must not run a whole update with its older key and checks.
    let phase = null;
    try {
      phase = JSON.parse(
        readFileSync(join(root, ".update", "state.json"), "utf8"),
      ).phase;
    } catch {}
    if (!["swapping", "installing", "restoring"].includes(phase)) throw error;
    console.log(
      `[update] the updater does not load (${message(error)}), so the copy saved before the update runs`,
    );
    updater = await load(
      join(root, ".update", "previous", "scripts", "update"),
    );
  }
  const { releaseSource, readSettings, run, key } = updater;
  const { env, token, databasePath, secrets, note } = await readSettings(root);
  // Longest first, so a value inside a longer one cannot leave the rest showing; under 8 characters they would hide ordinary words.
  const values = /** @type {string[]} */ (
    [token, ...secrets].filter(
      (value) => typeof value === "string" && value.length >= 8,
    )
  ).toSorted((a, b) => b.length - a.length);
  hide = (text) =>
    values.reduce((out, value) => out.replaceAll(value, "[hidden]"), text);
  if (note) console.log(`[update] ${note}`);
  await run({ root, ...releaseSource, token, secrets, databasePath, env, key });
} catch (error) {
  console.log(`[update] stopped: ${message(error)}`);
}
// Open connections must not hold the site back.
process.exit(0);
