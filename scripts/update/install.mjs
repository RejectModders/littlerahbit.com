// Putting a checked release in place of the running one while the site is
// stopped, and putting the old one back. Every file that is about to change or
// go is copied to .update/previous/ first; the state file says when files are
// in flux, so a start after a kill puts them back. The site runs from its own
// folder, and pnpm installs into a node_modules moved aside first, so there is
// no second copy and nothing stale. Never touched: .env files, the database and
// the pictures, .update/ itself, and any file neither release lists.
// node_modules and .next are moved aside before a build and back after a
// failed one, so going back needs no network.
import { spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { filesIn } from "./github.mjs";

/** @param {string} dir */
export function readState(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, "state.json"), "utf8"));
  } catch {
    return null;
  }
}

/** Written whole and renamed into place, so a kill never leaves half a file. @param {string} dir @param {unknown} state */
export function writeState(dir, state) {
  const file = join(dir, "state.json");
  writeFileSync(`${file}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

/**
 * A path as a git tree lists one: relative, forward slashes, no way up. Also
 * no part Windows could read as another name: a short name such as ENV~1 for
 * .env, or one ending in a dot or a space, which it trims. Refused everywhere,
 * so a release installs the same on every system.
 * @param {unknown} path
 */
export const plainPath = (path) =>
  typeof path === "string" &&
  path
    .split("/")
    .every(
      (part) =>
        part !== "" &&
        part !== "." &&
        part !== ".." &&
        !/[\\:\0]|~\d|[. ]$/.test(part),
    );

/** Setting names whose values never go in a log or the state file. */
export const secretName = /TOKEN|SECRET|HASH|PASSWORD|KEY/i;

/**
 * text with every value of 8 characters or more replaced by "[hidden]", the
 * longest first, so a value inside a longer one cannot leave the rest of the
 * longer one showing. Shorter values are left, as they would hide ordinary words.
 * @param {string} text @param {(string | undefined)[]} values
 */
export const hideValues = (text, values) =>
  /** @type {string[]} */ (
    values.filter((value) => typeof value === "string" && value.length >= 8)
  )
    .toSorted((a, b) => b.length - a.length)
    .reduce((out, value) => out.replaceAll(value, "[hidden]"), text);

/**
 * Which paths the updater must leave alone: what .gitignore keeps out of git
 * because the site writes it (the database with its -wal and -shm files, the
 * originals beside it, the uploads), the database at DATABASE_PATH when it is
 * inside the site folder, and the updater's and the build's own folders.
 * Compared without case, since on a disk that ignores it .ENV is .env.
 * @param {string} root
 * @param {string} [databasePath]
 * @returns {(path: string) => boolean}
 */
export function keeper(root, databasePath) {
  const database = databasePath
    ? relative(resolve(root), resolve(root, databasePath))
        .split(sep)
        .join("/")
        .toLowerCase()
    : "";
  const inside =
    database !== "" && !database.startsWith("..") && !isAbsolute(database);
  return (path) => {
    const lower = path.toLowerCase();
    const parts = lower.split("/");
    const top = parts[0];
    return (
      top.startsWith(".env") ||
      ["data", ".update", "node_modules", ".next"].includes(top) ||
      lower === "public/uploads" ||
      lower.startsWith("public/uploads/") ||
      parts.includes("originals") ||
      /\.db(-|$)/.test(/** @type {string} */ (parts.at(-1))) ||
      (inside && (lower === database || lower.startsWith(`${database}-`)))
    );
  };
}

/**
 * Where path is under root, after making sure no folder on the way is a link
 * or a file, so nothing is written outside the site folder.
 * @param {string} root
 * @param {string} path
 */
function placeIn(root, path) {
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) {
    const stat = lstatSync(join(root, ...parts.slice(0, i)), {
      throwIfNoEntry: false,
    });
    if (stat && !stat.isDirectory())
      throw new Error(
        `${parts.slice(0, i).join("/")} in the site folder is not a plain folder.`,
      );
  }
  return join(root, ...parts);
}

/**
 * Copies a file over another without a moment where it is half written. A
 * copy a kill left behind is removed first, and a failed rename leaves none.
 * @param {string} from @param {string} to
 */
function place(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  const temp = `${to}.update-new`;
  rmSync(temp, { force: true });
  copyFileSync(from, temp);
  try {
    renameSync(temp, to);
  } catch (error) {
    rmSync(temp, { force: true });
    throw error;
  }
}

/** Removes the folders above a removed file that are now empty. @param {string} root @param {string} file */
function prune(root, file) {
  for (
    let dir = dirname(file);
    dir !== resolve(root) && dir.startsWith(resolve(root));
    dir = dirname(dir)
  ) {
    try {
      rmdirSync(dir);
    } catch {
      return;
    }
  }
}

/**
 * Copies every existing file about to change or go to .update/previous/, and
 * returns the new release's paths that do not exist yet, which a rollback
 * removes. Nothing in the site folder changes here.
 * @param {string} root
 * @param {string[]} oldFiles
 * @param {string[]} newFiles
 * @param {(path: string) => boolean} keep
 */
export function backUp(root, oldFiles, newFiles, keep) {
  const previous = join(root, ".update", "previous");
  rmSync(previous, { recursive: true, force: true });
  mkdirSync(previous, { recursive: true });
  const fresh = new Set(newFiles);
  /** @type {string[]} */
  const added = [];
  for (const path of new Set([...oldFiles, ...newFiles])) {
    if (!plainPath(path))
      throw new Error(
        `${JSON.stringify(path)} is not a plain path, so nothing was changed.`,
      );
    if (keep(path)) continue;
    const target = placeIn(root, path);
    const stat = lstatSync(target, { throwIfNoEntry: false });
    if (!stat) {
      if (fresh.has(path)) added.push(path);
    } else if (!stat.isFile()) {
      throw new Error(`${path} in the site folder is not a plain file.`);
    } else {
      place(target, join(previous, ...path.split("/")));
    }
  }
  return added;
}

/**
 * Writes the new release over the old one and removes the files only the old
 * one had.
 * @param {string} root
 * @param {string} incoming the checked release
 * @param {string[]} oldFiles
 * @param {string[]} newFiles
 * @param {(path: string) => boolean} keep
 */
export function writeRelease(root, incoming, oldFiles, newFiles, keep) {
  const fresh = new Set(newFiles);
  // The updater's own files go last, so a kill before them leaves the old updater whole to put things back.
  const updater = (/** @type {string} */ path) =>
    path === "scripts/update.mjs" || path.startsWith("scripts/update/");
  for (const last of [false, true]) {
    for (const path of newFiles)
      if (updater(path) === last && !keep(path))
        place(join(incoming, ...path.split("/")), placeIn(root, path));
    for (const path of oldFiles) {
      if (updater(path) !== last || keep(path) || fresh.has(path)) continue;
      const target = placeIn(root, path);
      rmSync(target, { force: true });
      prune(root, target);
    }
  }
}

/**
 * Puts back what backUp saved and removes what the new release added. Safe
 * to run again after a kill halfway through.
 * @param {string} root
 * @param {string[]} added
 * @param {(path: string) => boolean} keep
 */
export function restore(root, added, keep) {
  const previous = join(root, ".update", "previous");
  const saved = lstatSync(previous, { throwIfNoEntry: false });
  // A link (or junction) in its place could point anywhere, so it is never followed, and nothing changes before that is known.
  if (saved && !saved.isDirectory())
    throw new Error(
      ".update/previous is not a plain folder, so nothing was put back from it.",
    );
  for (const path of added) {
    if (!plainPath(path) || keep(path)) continue;
    const target = placeIn(root, path);
    rmSync(target, { force: true });
    rmSync(`${target}.update-new`, { force: true });
    prune(root, target);
  }
  if (!saved) return;
  for (const path of filesIn(previous)) {
    const from = join(previous, ...path.split("/"));
    // Only the plain files backUp saved: a link put there is skipped, not followed.
    if (keep(path) || !plainPath(path) || !lstatSync(from).isFile()) continue;
    place(from, placeIn(root, path));
  }
}

/** What a build replaces, and where it waits meanwhile in .update. */
const built = ["node_modules", ".next"];
/** @param {string} root @param {string} name */
const asideOf = (root, name) => join(root, ".update", `previous-${name}`);

/** Moves node_modules and .next out of the way of a build. @param {string} root */
export function setAside(root) {
  mkdirSync(join(root, ".update"), { recursive: true });
  for (const name of built) {
    rmSync(asideOf(root, name), { recursive: true, force: true });
    if (existsSync(join(root, name)))
      renameSync(join(root, name), asideOf(root, name));
  }
}

/** Puts back what setAside moved. True when both came back. Safe to run again after a kill. @param {string} root */
export function putBack(root) {
  let whole = true;
  for (const name of built) {
    if (!existsSync(asideOf(root, name))) {
      whole = false;
      continue;
    }
    rmSync(join(root, name), { recursive: true, force: true });
    renameSync(asideOf(root, name), join(root, name));
  }
  return whole;
}

/** @param {string} root */
export function dropAside(root) {
  for (const name of built)
    rmSync(asideOf(root, name), { recursive: true, force: true });
}

/** Bytes under path, links not followed. @param {string} path @returns {number} */
export function sizeOf(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isDirectory()) return stat?.size ?? 0;
  return readdirSync(path).reduce(
    (sum, name) => sum + sizeOf(join(path, name)),
    0,
  );
}

/**
 * Runs pnpm through corepack (the version package.json names, as
 * scripts/start-panel.sh does) with fixed arguments and fails with the end of
 * its output, with the values of secret-looking settings in env hidden. The
 * output is kept back on success so the log stays one line a step. The error's
 * retry says whether another try could pass: pnpm or its child was killed
 * (a timeout, or memory) or the output names a network error.
 * @param {string[]} args
 * @param {{ cwd: string, env: NodeJS.ProcessEnv, minutes: number, hide?: string[] }} options hide: more values to keep out
 * of the output, such as the settings a build reads from .env itself
 * @returns {Promise<void>}
 */
export function pnpm(args, { cwd, env, minutes, hide = [] }) {
  return new Promise((done, fail) => {
    // The arguments are fixed words, so the shell Windows needs for corepack.cmd reads nothing from outside.
    const child = spawn("corepack", ["pnpm", ...args], {
      cwd,
      env,
      shell: process.platform === "win32",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: minutes * 60_000,
    });
    // A build can print the environment it got, panel variables included. The
    // secret-looking values are hidden before the output is cut, and the window
    // is that much longer, so what a cut leaves of one at its start goes too.
    const secrets = [
      ...Object.entries(env).flatMap(([name, value]) =>
        secretName.test(name) && value ? [value] : [],
      ),
      ...hide.filter(Boolean),
    ];
    const extra = Math.max(0, ...secrets.map((value) => value.length));
    let output = "";
    let cut = false;
    const keep = (/** @type {Buffer} */ chunk) => {
      output += chunk.toString();
      if (output.length > 3000 + extra)
        [output, cut] = [output.slice(-(3000 + extra)), true];
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    child.on("error", fail);
    child.on("close", (code, signal) => {
      if (code === 0) return done();
      const shown = hideValues(output, secrets);
      const tail = (cut ? shown.slice(extra) : shown)
        .trim()
        .split("\n")
        .slice(-15)
        .join("\n");
      const retry =
        signal !== null ||
        /\bsignal SIG[A-Z]+|fetch failed|Failed to fetch|E(NOTFOUND|AI_AGAIN|CONNREFUSED|CONNRESET|TIMEDOUT|HOSTUNREACH|NETUNREACH)\b/.test(
          output,
        );
      fail(
        Object.assign(
          new Error(
            `pnpm ${args[0]} failed (${signal ?? `exit code ${code}`})${tail ? `:\n${tail}` : ""}`,
          ),
          { retry },
        ),
      );
    });
  });
}
