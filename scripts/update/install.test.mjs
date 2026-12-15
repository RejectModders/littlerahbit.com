// The file work of the updater on its own: what it leaves alone, the order it
// writes in, what it puts back, and what a kill can leave behind.
import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, afterEach, beforeEach, test } from "node:test";
import {
  backUp,
  hideValues,
  keeper,
  plainPath,
  pnpm,
  putBack,
  restore,
  setAside,
  writeRelease,
} from "./install.mjs";
import { fakePnpm } from "./test-helpers.mjs";

const fake = fakePnpm();
after(() => fake.close());

let base = "";
let root = "";
beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), "update-install-"));
  root = join(base, "site");
  mkdirSync(root);
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

/** @param {string} path @param {string} content */
function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}
const read = (/** @type {string} */ path) =>
  readFileSync(join(root, path), "utf8");
/** Every *.update-new under root. */
const leftovers = () =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.name.endsWith(".update-new"))
    .map((entry) => entry.name);

/** Whether this system lets a test make a file link (Windows needs developer mode for it). */
function canLink() {
  try {
    symlinkSync(join(base, "missing"), join(base, "probe"), "file");
    rmSync(join(base, "probe"));
    return true;
  } catch {
    return false;
  }
}

test("protected paths are kept whatever their case: settings, the database, pictures and the build", () => {
  const keep = keeper(root, join(root, "Storage", "Site.sqlite"));
  for (const path of [
    ".env",
    ".ENV",
    ".Env.local",
    "data/littlerahbit.db",
    "DATA/littlerahbit.db-wal",
    "data/originals/a.jpg",
    "public/uploads/a.webp",
    "PUBLIC/Uploads/b/c.webp",
    "elsewhere/originals/a.jpg",
    "site.db",
    "elsewhere/site.DB-shm",
    "storage/site.sqlite",
    "STORAGE/site.sqlite-wal",
    ".UPDATE/state.json",
    "Node_Modules/x/index.js",
    ".NEXT/BUILD_ID",
  ]) {
    assert.equal(keep(path), true, path);
  }
  for (const path of [
    "app/page.tsx",
    "lib/db/schema.ts",
    "drizzle/0000_init.sql",
    "public/uploads.png",
    "public/icon.png",
    "storage/other.sqlite",
    "scripts/update.mjs",
    "databases.md",
  ]) {
    assert.equal(keep(path), false, path);
  }
  // A database outside the site folder protects nothing inside it.
  assert.equal(
    keeper(root, join(base, "storage", "site.sqlite"))("storage/site.sqlite"),
    false,
  );
});

test("the updater's own files are written last, so a failure before them leaves the old updater whole", () => {
  const incoming = join(base, "incoming");
  for (const path of ["scripts/update/run.mjs", "app/a.txt", "zz/b.txt"])
    write(join(incoming, path), `new ${path}`);
  write(join(root, "scripts/update/run.mjs"), "old updater");
  write(join(root, "scripts/update/gone.mjs"), "old module");
  // A folder where zz/b.txt goes makes its write fail.
  mkdirSync(join(root, "zz/b.txt"), { recursive: true });
  const newFiles = ["scripts/update/run.mjs", "app/a.txt", "zz/b.txt"];
  assert.throws(() =>
    writeRelease(
      root,
      incoming,
      ["scripts/update/run.mjs", "scripts/update/gone.mjs"],
      newFiles,
      keeper(root),
    ),
  );
  assert.equal(read("scripts/update/run.mjs"), "old updater");
  assert.equal(read("scripts/update/gone.mjs"), "old module");
  assert.equal(read("app/a.txt"), "new app/a.txt");
  assert.deepEqual(leftovers(), []);
  rmSync(join(root, "zz"), { recursive: true });
  writeRelease(
    root,
    incoming,
    ["scripts/update/run.mjs", "scripts/update/gone.mjs"],
    newFiles,
    keeper(root),
  );
  assert.equal(read("scripts/update/run.mjs"), "new scripts/update/run.mjs");
  assert.equal(existsSync(join(root, "scripts/update/gone.mjs")), false);
});

test("restore skips links in .update/previous and removes copies a kill left behind", (t) => {
  if (!canLink())
    return t.skip("this system does not let a test make a file link");
  const keep = keeper(root);
  write(join(root, "app/page.txt"), "old page");
  write(join(base, "outside.txt"), "a file outside the site");
  const added = backUp(
    root,
    ["app/page.txt"],
    ["app/page.txt", "app/new.txt"],
    keep,
  );
  assert.deepEqual(added, ["app/new.txt"]);
  // What a kill between copy and rename leaves, one of them read-only, and the new release's files.
  write(join(root, "app/page.txt"), "new page");
  write(join(root, "app/new.txt"), "new file");
  write(join(root, "app/new.txt.update-new"), "half");
  write(join(root, "app/page.txt.update-new"), "half");
  chmodSync(join(root, "app/page.txt.update-new"), 0o444);
  // Something planted a link among the saved files.
  symlinkSync(
    join(base, "outside.txt"),
    join(root, ".update/previous/app/leak.txt"),
    "file",
  );
  restore(root, added, keep);
  assert.equal(read("app/page.txt"), "old page");
  assert.equal(existsSync(join(root, "app/new.txt")), false);
  assert.equal(existsSync(join(root, "app/leak.txt")), false);
  assert.deepEqual(leftovers(), []);
});

test("paths Windows would read as another file (short names, a trailing dot or space) are refused before anything changes", () => {
  write(join(root, ".env"), "SECRET=kept");
  write(join(root, ".update/state.json"), "{}");
  for (const path of [
    "ENV~1",
    "ENV~1.LOC",
    "UPDATE~1/x",
    "NODE_M~1/x",
    "NEXT~1/x",
    "app./x",
    "app /x",
    "page.txt.",
    "page.txt ",
  ]) {
    assert.equal(plainPath(path), false, path);
    assert.throws(
      () => backUp(root, ["app/page.txt"], [path], keeper(root)),
      /is not a plain path/,
      path,
    );
  }
  assert.equal(plainPath("notes~draft.txt"), true);
  assert.equal(read(".env"), "SECRET=kept");
  assert.equal(read(".update/state.json"), "{}");
  assert.deepEqual(readdirSync(root).toSorted(), [".env", ".update"]);
});

test("restore refuses a .update/previous that is a link, and copies nothing from where it points", () => {
  write(join(base, "outside/app/from-outside.txt"), "from outside");
  mkdirSync(join(root, ".update"));
  symlinkSync(
    join(base, "outside"),
    join(root, ".update/previous"),
    "junction",
  );
  // A file the new release added, which going back would remove: refused before anything changes, it stays.
  write(join(root, "lib/added.txt"), "added by the new release");
  assert.throws(
    () => restore(root, ["lib/added.txt"], keeper(root)),
    /\.update\/previous is not a plain folder/,
  );
  assert.equal(read("lib/added.txt"), "added by the new release");
  assert.equal(existsSync(join(root, "app")), false);
});

test("secrets are hidden in pnpm's output before it is cut, the longest first, and short values are left", async () => {
  // A key of 30 lines printed near the end, so the 15 lines kept start inside it.
  // The header and footer are built in pieces so a secret scanner does not mistake this made up key for a real one.
  const header = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
  const footer = ["-----END", "PRIVATE KEY-----"].join(" ");
  const key = [
    header,
    ...Array.from({ length: 30 }, (_, index) => `key-line-${index}`),
    footer,
  ].join("\n");
  const long = "outer-secret-value-with-inner-token-inside";
  write(
    join(root, "package.json"),
    JSON.stringify({
      name: "x",
      version: "1.0.0",
      scripts: { fail: "node print.mjs" },
    }),
  );
  write(
    join(root, "print.mjs"),
    `console.log(${JSON.stringify(["short1", key, long].join("\n"))}); process.exit(1)\n`,
  );
  // The value inside the longer one comes first, as the environment may list them.
  const env = fake.env({
    INNER_TOKEN: "inner-token",
    OUTER_SECRET: long,
    PANEL_PRIVATE_KEY: key,
    SHORT_PASSWORD: "short1",
  });
  const error = await pnpm(["run", "fail"], {
    cwd: root,
    env,
    minutes: 2,
  }).then(
    () => new Error("pnpm passed"),
    (/** @type {Error} */ problem) => problem,
  );
  assert.match(error.message, /pnpm run failed/);
  assert.match(error.message, /\[hidden\]/);
  for (const part of [
    "key-line-",
    "END PRIVATE KEY",
    "outer-secret",
    "-inside",
  ])
    assert.doesNotMatch(error.message, new RegExp(part));
  // Too short to hide without hiding ordinary words too, as docs/README.md says.
  assert.equal(hideValues("short1 and more", ["short1"]), "short1 and more");
  assert.equal(
    hideValues("a outer-secret-value-with-inner-token-inside b", [
      "inner-token",
      long,
    ]),
    "a [hidden] b",
  );
});

test("node_modules and .next go aside for a build and come back after a failed one, even after a kill halfway", () => {
  write(join(root, "node_modules/a/index.js"), "old a");
  write(join(root, ".next/BUILD_ID"), "old");
  setAside(root);
  assert.equal(existsSync(join(root, "node_modules")), false);
  write(join(root, "node_modules/b/index.js"), "half an install");
  assert.equal(putBack(root), true);
  assert.equal(read("node_modules/a/index.js"), "old a");
  assert.equal(existsSync(join(root, "node_modules/b")), false);
  assert.equal(read(".next/BUILD_ID"), "old");
  // Run again, as after a kill in the middle: nothing is lost.
  assert.equal(putBack(root), false);
  assert.equal(read("node_modules/a/index.js"), "old a");
});

test("a secret from .env that the environment never had is hidden when a cut would leave its end", async () => {
  const secret = "dotenv-only-secret-" + "x".repeat(40);
  write(
    join(root, "package.json"),
    JSON.stringify({
      name: "x",
      version: "1.0.0",
      scripts: { fail: "node print.mjs" },
    }),
  );
  // The secret starts just inside the window pnpm's output keeps, so the part that remains after the cut is its end.
  write(
    join(root, "print.mjs"),
    `console.log(${JSON.stringify("a".repeat(3000 - 20) + secret + "z".repeat(10))}); process.exit(1)\n`,
  );
  const error = await pnpm(["run", "fail"], {
    cwd: root,
    env: fake.env(),
    minutes: 2,
    hide: [secret],
  }).then(
    () => new Error("pnpm passed"),
    (/** @type {Error} */ problem) => problem,
  );
  assert.match(error.message, /pnpm run failed/);
  assert.doesNotMatch(error.message, /x{10}/);
});
