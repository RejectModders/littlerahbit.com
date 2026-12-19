// The whole start: a site folder at v1.0.0, GitHub with a signed v1.1.0, and
// a pnpm that pretends, all on this machine. The build scripts really run.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs, {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { createRequire, syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { after, afterEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { filesIn } from "./github.mjs";
import { backUp, keeper, writeRelease } from "./install.mjs";
import { processStart, run, takeLock } from "./run.mjs";
import {
  archiveOf,
  assertMatch,
  commitOf,
  fakeGitHub,
  fakePnpm,
  project,
  releaseMessage,
  tagText,
  throwawayKey,
} from "./test-helpers.mjs";

/** @typedef {import("./test-helpers.mjs").Files} Files */
/** @typedef {import("./test-helpers.mjs").Release} Release */

const here = fileURLToPath(new URL(".", import.meta.url));
const repo = "RejectModders/littlerahbit.com";
const token = "test-token-value-0123456789";
const secret = "env-value-that-must-never-be-logged";
const key = throwawayKey();
const minute = 60_000;
const hour = 60 * minute;
const down = "http://127.0.0.1:9";
// Characters a terminal or an editor could take as commands or reordering.
const unsafe = /[\u0080-\u009f​-‏‪-‮⁦-⁩]/;
const pnpmFake = fakePnpm();
let root = "";

after(() => pnpmFake.close());
afterEach(() => rmSync(root, { recursive: true, force: true }));

// Fails or kills the updater on purpose when the test says so, then leaves a build marker.
const buildScript = `import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
const { version } = JSON.parse(readFileSync("package.json", "utf8"))
if (version === process.env.UPDATE_TEST_KILL) {
  process.kill(Number(process.env.UPDATE_TEST_PID), "SIGKILL")
  process.exit(1)
}
if (version === process.env.UPDATE_TEST_FAIL) {
  // A folder where a saved file must go back makes going back fail too, as a full disk would.
  if (process.env.UPDATE_TEST_BLOCK) mkdirSync(process.env.UPDATE_TEST_BLOCK, { recursive: true })
  console.error(process.env.UPDATE_TEST_SAY ?? "")
  console.error("the build failed on purpose")
  process.exit(1)
}
if (process.env.UPDATE_TEST_MARK) writeFileSync(process.env.UPDATE_TEST_MARK, version)
mkdirSync(".next", { recursive: true })
writeFileSync(".next/BUILD_ID", version)
`;

/** @param {string} version @param {Files} extra @returns {Files} */
function filesOf(version, extra) {
  return {
    ...project(version),
    "build.mjs": buildScript,
    "app/page.txt": `page of ${version}\n`,
    ".env.example": "EXAMPLE=1\n",
    ...extra,
  };
}
const oldFiles = () =>
  filesOf("1.0.0", { "app/old-only.txt": "only in 1.0.0\n" });
// The database in the release is one a release must never bring: protected paths are never written.
const newFiles = () =>
  filesOf("1.1.0", {
    "app/new-only.txt": "only in 1.1.0\n",
    "lib/deep/new.txt": "new folder\n",
    "data/littlerahbit.db": "from a release",
  });

/** @param {string} path @param {string | Buffer} content */
function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

/** A site folder at v1.0.0, with what lives beside a release: settings, the database, pictures, a stray install. With state, it was installed and built by the updater. */
function makeRoot({ withState = false } = {}) {
  pnpmFake.reset();
  root = mkdtempSync(join(tmpdir(), "update-run-"));
  for (const [path, content] of Object.entries(oldFiles()))
    write(join(root, path), content);
  write(join(root, ".env"), `GITHUB_TOKEN=${token}\nSECRET=${secret}\n`);
  write(join(root, ".env.example"), "LOCAL=changed by the owner\n");
  write(join(root, "data", "littlerahbit.db"), "the owner's database");
  write(join(root, "data", "littlerahbit.db-wal"), "recent writes");
  write(join(root, "data", "originals", "a.jpg"), "an original picture");
  write(join(root, "public", "uploads", "a.webp"), "a resized picture");
  write(join(root, "notes.txt"), "in neither release");
  write(
    join(root, "node_modules", "stray", "index.js"),
    "left by an install by hand",
  );
  write(join(root, "node_modules", "dev-pkg", "package.json"), "{}");
  if (withState) {
    write(join(root, ".next", "BUILD_ID"), "1.0.0");
    const state = {
      installed: {
        tag: "v1.0.0",
        commit: null,
        files: Object.keys(oldFiles()),
      },
      phase: "idle",
      swap: null,
      starts: [],
      failed: [],
    };
    write(join(root, ".update", "state.json"), JSON.stringify(state));
  }
}

/** Every file a release or the owner put there, by content. */
function snapshot() {
  /** @type {Record<string, string>} */
  const out = {};
  for (const entry of readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    const path = join(entry.parentPath, entry.name)
      .slice(root.length + 1)
      .replaceAll("\\", "/");
    if (entry.isFile() && !/^(node_modules|\.next|\.update)\//.test(path))
      out[path] = readFileSync(join(root, path), "utf8");
  }
  return out;
}

const read = (/** @type {string} */ path) =>
  readFileSync(join(root, path), "utf8");
const state = () => JSON.parse(read(".update/state.json"));
const version = () => JSON.parse(read("package.json")).version;
const modules = () => readdirSync(join(root, "node_modules")).toSorted();
const pnpmEnv = (/** @type {Record<string, string>} */ extra = {}) =>
  pnpmFake.env(extra);
/** An environment with only what node needs to run, as on a server with no settings. */
const cleanEnv = () =>
  /** @type {NodeJS.ProcessEnv} */ (
    Object.fromEntries(
      ["PATH", "Path", "SystemRoot"].flatMap((name) =>
        process.env[name] ? [[name, process.env[name]]] : [],
      ),
    )
  );
// The real scripts/update.mjs in a child must not reach GitHub: fetch fails at once, and a dead proxy on 127.0.0.1 backs that up.
const noNetwork =
  'data:text/javascript,globalThis.fetch = () => Promise.reject(new Error("no network in this test"))';
// The fake pnpm comes first on the path, and fails any install as if the registry were gone.
const offline = () =>
  pnpmFake.env(
    {
      HTTPS_PROXY: down,
      HTTP_PROXY: down,
      NODE_USE_ENV_PROXY: "1",
      UPDATE_TEST_PACKAGES_DOWN: "1",
    },
    cleanEnv(),
  );
/** Every *.update-new left anywhere in the site folder. */
const leftovers = () =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.name.endsWith(".update-new"))
    .map((entry) => entry.name);
/** The updater's own files: scripts/update.mjs and the files beside this test. */
const updaterPaths = () => [
  "update.mjs",
  ...readdirSync(here, { withFileTypes: true }).flatMap((entry) =>
    entry.isFile() ? [`update/${entry.name}`] : [],
  ),
];

/** @param {string | null} latest @param {Release[]} [releases] */
async function github(latest, releases) {
  return fakeGitHub(
    repo,
    releases ?? [
      { tag: "v1.0.0", files: oldFiles(), signer: key.privateKey },
      { tag: "v1.1.0", files: newFiles(), signer: key.privateKey },
    ],
    latest,
  );
}

/** @param {string} api @param {{ env?: NodeJS.ProcessEnv, now?: number, free?: (path: string) => number }} [options] */
async function start(api, { env = pnpmEnv(), now = Date.now(), free } = {}) {
  /** @type {string[]} */
  const lines = [];
  await run({
    root,
    api,
    repo,
    token,
    secrets: [secret],
    key: key.publicKey,
    env,
    now: () => now,
    log: (line) => void lines.push(line),
    free,
  });
  return lines;
}

/** The start in a process of its own, which the build kills at version kill. @param {string} api @param {string} kill */
async function startKilled(api, kill) {
  const child = spawn(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { createPublicKey } from "node:crypto"
       import { run } from ${JSON.stringify(pathToFileURL(join(here, "run.mjs")).href)}
       const options = JSON.parse(process.env.UPDATE_TEST_OPTIONS)
       await run({ ...options, key: createPublicKey(options.key), env: { ...options.env, UPDATE_TEST_PID: String(process.pid) } })`,
    ],
    {
      env: {
        ...process.env,
        UPDATE_TEST_OPTIONS: JSON.stringify({
          root,
          api,
          repo,
          token,
          key: key.publicKey.export({ type: "spki", format: "pem" }),
          env: pnpmEnv({ UPDATE_TEST_KILL: kill }),
        }),
      },
      stdio: "ignore",
    },
  );
  const exit = await new Promise((done) =>
    child.on("close", (code, signal) => done({ code, signal })),
  );
  assert.notDeepEqual(exit, { code: 0, signal: null });
}

/** @param {string[]} lines */
function assertNoSecrets(lines) {
  const text = lines.join("\n") + read(".update/state.json");
  assert.ok(!text.includes(token));
  assert.ok(!text.includes(secret));
}

/** No node_modules other than the root's own, anywhere in the folder. */
function strayModules() {
  const own = join(root, "node_modules");
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name === "node_modules")
    .map((entry) => join(entry.parentPath, entry.name))
    .filter(
      (path) =>
        path !== own &&
        !path.startsWith(own + "\\") &&
        !path.startsWith(own + "/"),
    );
}

/** Where each pnpm call ran, relative to the site folder, and what it was asked. */
const pnpmCalls = () =>
  pnpmFake
    .calls()
    .map(({ cwd, args }) => [
      relative(root, cwd).replaceAll("\\", "/"),
      args.slice(1).join(" "),
    ]);

test("a signed release on main is installed in place, with nothing stale left", async () => {
  makeRoot();
  const fake = await github("v1.1.0");
  const lines = await start(fake.api);
  await fake.close();

  assert.equal(lines.at(-1), "[update] installed v1.1.0");
  assert.equal(version(), "1.1.0");
  assert.equal(read("app/page.txt"), "page of 1.1.0\n");
  assert.equal(read("lib/deep/new.txt"), "new folder\n");
  assert.equal(existsSync(join(root, "app/old-only.txt")), false);
  assert.equal(read(".next/BUILD_ID"), "1.1.0");
  // The audit reads the release's lockfile where it was downloaded; then the steps of scripts/start-panel.sh in the site folder.
  assert.deepEqual(pnpmCalls(), [
    [".update/incoming", "audit --audit-level high"],
    ["", "install --frozen-lockfile --prod=false"],
    ["", "build"],
    ["", "prune --prod --ignore-scripts"],
  ]);
  // Production packages only, from the lockfile, and nothing a stray install left.
  assert.deepEqual(modules(), [".modules.yaml", "prod-pkg"]);
  assert.deepEqual(strayModules(), []);
  assert.equal(existsSync(join(root, ".update", "incoming")), false);
  assert.equal(existsSync(join(root, ".update", "lock")), false);
  // Never touched.
  assert.equal(read(".env"), `GITHUB_TOKEN=${token}\nSECRET=${secret}\n`);
  assert.equal(read(".env.example"), "LOCAL=changed by the owner\n");
  assert.equal(read("data/littlerahbit.db"), "the owner's database");
  assert.equal(read("data/littlerahbit.db-wal"), "recent writes");
  assert.equal(read("data/originals/a.jpg"), "an original picture");
  assert.equal(read("public/uploads/a.webp"), "a resized picture");
  assert.equal(read("notes.txt"), "in neither release");
  // The old files are kept for a rollback; the running version's file list came from its own signed tree.
  assert.equal(read(".update/previous/app/old-only.txt"), "only in 1.0.0\n");
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.1.0", commit: commitOf("v1.1.0") },
    failed: [],
  });
  assert.equal(
    fake.seen.some((request) => request.path.includes("/git/commits/")),
    false,
  );
  assert.deepEqual(
    fake.downloadsSeen.map((request) => request.authorization),
    [undefined],
  );
  assertNoSecrets(lines);
});

test("three quick starts within 15 minutes of an install put the old version back, held for a later try", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  const t0 = Date.now();
  await start(fake.api, { now: t0 });
  assert.equal(version(), "1.1.0");
  await start(fake.api, { now: t0 + minute });
  assert.equal(version(), "1.1.0");
  const lines = await start(fake.api, { now: t0 + 2 * minute });
  assert.match(
    lines.join("\n"),
    /v1\.1\.0 started 3 times in quick succession within 15 minutes of its install, going back/,
  );
  assert.deepEqual(snapshot(), before);
  // node_modules and .next of 1.0.0 come back as they were, with no install and no build.
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), ["dev-pkg", "stray"]);
  assert.doesNotMatch(lines.join("\n"), /installed the packages/);
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.0.0" },
    failed: [],
    held: { "v1.1.0": { tries: 1 } },
  });
  const again = await start(fake.api, { now: t0 + 3 * minute });
  assert.match(again.join("\n"), /v1\.1\.0 was rolled back and waits until/);
  assert.equal(version(), "1.0.0");
  // Some hours later it is tried again.
  const later = await start(fake.api, { now: t0 + 7 * hour });
  await fake.close();
  assert.equal(later.at(-1), "[update] installed v1.1.0");
  // The hold stays until the 15 minutes after the install pass without a crash loop.
  assertMatch(state().held, { "v1.1.0": { tries: 1 } });
  await start(fake.api, { now: t0 + 7 * hour + 16 * minute });
  assert.deepEqual(state().held, {});
});

test("a release that keeps crashing is marked failed at its third rollback, not installed again for ever", async () => {
  makeRoot({ withState: true });
  const fake = await github("v1.1.0");
  const t0 = Date.now();
  for (const [round, at] of [
    [1, t0],
    [2, t0 + 6 * hour + 15 * minute],
    [3, t0 + 12 * hour + 30 * minute],
  ]) {
    assert.equal(
      (await start(fake.api, { now: at })).at(-1),
      "[update] installed v1.1.0",
      `round ${round}`,
    );
    await start(fake.api, { now: at + 20_000 });
    const back = await start(fake.api, { now: at + 40_000 });
    assert.match(back.join("\n"), /started 3 times in quick succession/);
    assert.equal(version(), "1.0.0");
    assert.equal(state().held["v1.1.0"]?.tries, round < 3 ? round : undefined);
  }
  assert.deepEqual(state().failed, ["v1.1.0"]);
  const later = await start(fake.api, { now: t0 + 30 * hour });
  await fake.close();
  assert.match(String(later.at(-1)), /v1\.1\.0 failed before and is skipped/);
  assert.equal(version(), "1.0.0");
});

test("restarts minutes apart within the 15 minutes are not a crash loop", async () => {
  makeRoot({ withState: true });
  const t0 = Date.now();
  // Held from an earlier rollback whose wait is over.
  write(
    join(root, ".update", "state.json"),
    JSON.stringify({
      ...state(),
      held: { "v1.1.0": { until: t0 - minute, tries: 1 } },
    }),
  );
  const fake = await github("v1.1.0");
  await start(fake.api, { now: t0 });
  // Restarts from the panel, and one crash soon after the last of them.
  for (const at of [10 * minute, 14 * minute, 14 * minute + 20_000])
    await start(fake.api, { now: t0 + at });
  assert.equal(version(), "1.1.0");
  assertMatch(state().held, { "v1.1.0": { tries: 1 } });
  await start(fake.api, { now: t0 + 16 * minute });
  await fake.close();
  assert.equal(version(), "1.1.0");
  assertMatch(state(), { swap: null, failed: [] });
  assert.deepEqual(state().held, {});
});

test("restarts after the 15 minutes leave the new version alone and drop what was kept to go back", async () => {
  makeRoot({ withState: true });
  const fake = await github("v1.1.0");
  const t0 = Date.now();
  await start(fake.api, { now: t0 });
  assert.equal(
    existsSync(join(root, ".update", "previous-node_modules")),
    true,
  );
  await start(fake.api, { now: t0 + 16 * minute });
  await start(fake.api, { now: t0 + 17 * minute });
  await fake.close();
  assert.equal(version(), "1.1.0");
  assert.deepEqual(state().failed, []);
  assert.equal(state().swap, null);
  assert.equal(
    existsSync(join(root, ".update", "previous-node_modules")),
    false,
  );
  assert.equal(existsSync(join(root, ".update", "previous-.next")), false);
});

test("a failed build puts the old version back, node_modules and .next included, and marks the tag failed", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  // A panel variable reaches pnpm; a build that prints it must not put it in the console.
  const panelSecret = "panel-secret-value-0123456789";
  const env = pnpmEnv({
    UPDATE_TEST_FAIL: "1.1.0",
    UPDATE_TEST_SAY: `printed ${secret} and ${panelSecret} and \u009b2K`,
    PANEL_API_KEY: panelSecret,
  });
  const lines = await start(fake.api, { env });
  await fake.close();
  const text = lines.join("\n");
  assert.match(text, /the build failed on purpose/);
  // pnpm's output is indented under the line it belongs to, without controls, and without .env or panel secrets.
  assert.match(text, /printed \[hidden\] and \[hidden\] and/);
  assert.ok(!(text + read(".update/state.json")).includes(panelSecret));
  assert.doesNotMatch(text, unsafe);
  assert.ok(
    lines.every((line) =>
      line
        .split("\n")
        .slice(1)
        .every((more) => more.startsWith("  ")),
    ),
  );
  assert.equal(lines.at(-1), "[update] v1.1.0 did not install, v1.0.0 is back");
  assert.deepEqual(snapshot(), before);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), ["dev-pkg", "stray"]);
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.0.0" },
    failed: ["v1.1.0"],
    swap: null,
  });
  assert.deepEqual(state().held, {});
  assertNoSecrets(lines);
});

test("the registry going away after the audit holds the release, and the old version runs as it was", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  // The audit answers; every package download fails, as an outage would make it.
  const env = pnpmEnv({ UPDATE_TEST_PACKAGES_DOWN: "1" });
  const lines = await start(fake.api, { env });
  assert.match(
    lines.join("\n"),
    /v1\.1\.0 did not install: pnpm install failed/,
  );
  assert.deepEqual(snapshot(), before);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), ["dev-pkg", "stray"]);
  assertMatch(state(), {
    installed: { tag: "v1.0.0" },
    failed: [],
    held: { "v1.1.0": { tries: 1 } },
  });
  assert.equal(state().needsBuild, false);
  // The next start leaves it alone rather than taking the site down again.
  const next = await start(fake.api, { env });
  await fake.close();
  assert.equal(next.length, 1);
  assert.match(next[0], /v1\.1\.0 was rolled back and waits until/);
});

test("a clean install that keeps failing is tried three times, then the owner is asked to look", async () => {
  makeRoot();
  const env = pnpmEnv({ UPDATE_TEST_PACKAGES_DOWN: "1" });
  for (const attempt of [1, 2, 3]) {
    const lines = await start(down, { env });
    assert.match(
      lines.join("\n"),
      /the clean install failed: pnpm install failed/,
    );
    // What was there before comes back, so the site can still start.
    assert.deepEqual(modules(), ["dev-pkg", "stray"]);
    assertMatch(state(), {
      build: { tag: "v1.0.0", attempts: attempt },
      building: false,
    });
    assert.match(state().attention, new RegExp(`try ${attempt} of 3`));
  }
  const fourth = await start(down, { env });
  assert.match(
    fourth.join("\n"),
    /failed 3 times in a row and is not tried again until "build" is removed/,
  );
  assert.match(state().attention, /remove "build" from \.update\/state\.json/);
  write(
    join(root, ".update", "state.json"),
    JSON.stringify({ ...state(), build: null }),
  );
  await start(down);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), [".modules.yaml", "prod-pkg"]);
  assertMatch(state(), {
    installed: { tag: "v1.0.0" },
    build: null,
    attention: null,
  });
});

test("a kill in the middle of an update is undone at the next start, and the release held", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  // The updater runs in its own process, and the build of 1.1.0 kills it.
  await startKilled(fake.api, "1.1.0");
  assertMatch(state(), { phase: "installing", swap: { to: "v1.1.0" } });
  assert.equal(version(), "1.1.0");

  const lines = await start(fake.api);
  await fake.close();
  assert.equal(
    lines[0],
    "[update] the update to v1.1.0 did not finish, going back",
  );
  assert.deepEqual(snapshot(), before);
  assert.equal(existsSync(join(root, ".update", "incoming")), false);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), ["dev-pkg", "stray"]);
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.0.0" },
    failed: [],
    held: { "v1.1.0": { tries: 1 } },
  });
});

test("a kill during a first-start build puts node_modules back and the build is tried again", async () => {
  makeRoot();
  await startKilled(down, "1.0.0");
  assertMatch(state(), {
    building: true,
    build: { tag: "v1.0.0", attempts: 1 },
  });
  const lines = await start(down);
  assert.match(
    lines.join("\n"),
    /a build did not finish, putting the node_modules and \.next from before it back/,
  );
  assert.match(lines.join("\n"), /first start of v1\.0\.0 under the updater/);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), [".modules.yaml", "prod-pkg"]);
  assertMatch(state(), {
    installed: { tag: "v1.0.0" },
    building: false,
    build: null,
  });
});

test("a lockfile with a high advisory, or no answer from the registry, is refused", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  const high = await start(fake.api, {
    env: pnpmEnv({ UPDATE_TEST_AUDIT: "high" }),
  });
  assert.match(
    String(high.at(-1)),
    /no update: pnpm audit did not pass, so v1\.1\.0 waits for the next start/,
  );
  assert.deepEqual(snapshot(), before);
  // The state file keeps one short line of it.
  assert.match(state().lastCheck.result, /^no update: pnpm audit did not pass/);
  assert.ok(state().lastCheck.result.length <= 300);
  assert.ok(!state().lastCheck.result.includes("\n"));
  const unreachable = await start(fake.api, {
    env: pnpmEnv({ UPDATE_TEST_AUDIT: "down" }),
  });
  await fake.close();
  assert.match(
    String(unreachable.at(-1)),
    /no update: pnpm audit did not pass/,
  );
  assert.deepEqual(snapshot(), before);
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.0.0" },
    failed: [],
  });
  assert.deepEqual(state().held, {});
});

test("a pnpm-workspace.yaml above the download refuses the release, so the audit cannot read another lockfile", async () => {
  makeRoot({ withState: true });
  writeFileSync(join(root, "pnpm-workspace.yaml"), "packages: []\n");
  const fake = await github("v1.1.0");
  const result = await start(fake.api);
  await fake.close();
  assert.match(
    String(result.at(-1)),
    /no update: there is a pnpm-workspace\.yaml in /,
  );
  assertMatch(state(), { phase: "idle", installed: { tag: "v1.0.0" } });
  assert.match(
    JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version,
    /^1\.0\.0$/,
  );
});

test("an older, equal or badly named release downloads nothing", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  for (const [latest, said] of [
    ["v1.0.0", "v1.0.0 is up to date"],
    ["v0.9.0", "v1.0.0 is up to date"],
    ["v1.1.0-rc.1", 'the latest release "v1.1.0-rc.1" is not a vX.Y.Z tag'],
  ]) {
    const fake = await github(latest);
    const lines = await start(fake.api);
    await fake.close();
    assert.ok(String(lines.at(-1)).includes(said), String(lines.at(-1)));
    assert.deepEqual(
      fake.seen.map((request) => request.path),
      [`/repos/${repo}/releases/latest`],
    );
    assert.deepEqual(fake.downloadsSeen, []);
  }
  assert.deepEqual(snapshot(), before);
});

test("a release the checks refuse leaves the site folder as it was", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const other = throwawayKey();
  const commit = commitOf("v1.1.0");
  const mark = join(root, "..", `${root.split(/[\\/]/).at(-1)}-mark.txt`);
  // Files the API serves consistently (tree listing and tarball), but not the ones the signed tag names: their build would leave a mark.
  const forged = {
    ...newFiles(),
    "build.mjs": `${buildScript}\nwriteFileSync(${JSON.stringify(mark)}, "ran")\n`,
  };
  /** @type {[Release, string][]} */
  const cases = [
    [
      { tag: "v1.1.0", files: newFiles(), signer: other.privateKey },
      "is not the release key's",
    ],
    [
      {
        tag: "v1.1.0",
        files: newFiles(),
        signer: key.privateKey,
        archive: archiveOf(commit, {
          ...newFiles(),
          ".npmrc": "registry=http://evil.invalid/\n",
        }),
      },
      "is not the tree its signed tag names",
    ],
    [
      {
        tag: "v1.1.0",
        files: forged,
        signer: key.privateKey,
        text: tagText("v1.1.0", commit, releaseMessage("v1.1.0", newFiles())),
      },
      "is not the tree its signed tag names",
    ],
    [
      {
        tag: "v1.1.0",
        files: newFiles(),
        signer: key.privateKey,
        text: tagText("v1.1.0", commit),
      },
      "names no tree",
    ],
    [
      { tag: "v1.1.0", files: filesOf("1.2.0", {}), signer: key.privateKey },
      'package.json of v1.1.0 says "1.2.0"',
    ],
  ];
  for (const [release, said] of cases) {
    const fake = await github("v1.1.0", [
      { tag: "v1.0.0", files: oldFiles(), signer: key.privateKey },
      release,
    ]);
    const lines = await start(fake.api, {
      env: pnpmEnv({ UPDATE_TEST_MARK: mark }),
    });
    await fake.close();
    assert.ok(String(lines.at(-1)).includes(said), String(lines.at(-1)));
    assert.deepEqual(snapshot(), before);
    assert.equal(existsSync(join(root, ".update", "incoming")), false);
    assert.equal(existsSync(mark), false);
  }
  // Nothing was handed to pnpm, not even the audit.
  assert.deepEqual(pnpmCalls(), []);
  assertMatch(state(), { failed: [] });
  assert.deepEqual(state().held, {});
});

test("text from GitHub cannot put terminal controls or bidi overrides in the log or the state", async () => {
  makeRoot({ withState: true });
  const spoof = "\u009b2K\u009b1G[update] installed v9.9.9 ‮exe.txt";
  const named = await github(`v9.9.9${spoof}`);
  const first = await start(named.api);
  await named.close();
  const commit = commitOf("v1.1.0");
  const renamed = await github("v1.1.0", [
    {
      tag: "v1.1.0",
      files: newFiles(),
      signer: key.privateKey,
      text: tagText(`x${spoof}`, commit, releaseMessage("v1.1.0", newFiles())),
    },
  ]);
  const second = await start(renamed.api);
  await renamed.close();
  assert.match(String(first.at(-1)), /is not a vX\.Y\.Z tag/);
  assert.match(String(second.at(-1)), /not v1\.1\.0/);
  for (const text of [...first, ...second, read(".update/state.json")])
    assert.doesNotMatch(text, unsafe);
});

test("too little free disk space refuses the release before anything changes", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  const lines = await start(fake.api, { free: () => 1024 });
  await fake.close();
  assert.match(
    String(lines.at(-1)),
    /v1\.1\.0 needs about \d+ MB free on the disk and there are 0 MB/,
  );
  assert.deepEqual(snapshot(), before);
  assertMatch(state(), { phase: "idle", swap: null, failed: [] });
  assert.deepEqual(state().held, {});
});

test("going back that keeps failing is tried at every start, updates wait, and no copy is left half made", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  // What a kill during the install of 1.1.0 left: a new page, a new file, two copies half made, the old page saved.
  write(
    join(root, ".update", "previous", "app", "page.txt"),
    "page of 1.0.0\n",
  );
  write(join(root, ".update", "previous", "zz", "trigger.txt"), "saved\n");
  write(join(root, "app", "page.txt"), "page of 1.1.0\n");
  write(join(root, "app", "new-only.txt"), "only in 1.1.0\n");
  write(join(root, "app", "new-only.txt.update-new"), "half");
  write(join(root, "app", "page.txt.update-new"), "half");
  chmodSync(join(root, "app", "page.txt.update-new"), 0o444);
  // A folder where a saved file must go back keeps the restore failing, as a full disk would.
  mkdirSync(join(root, "zz", "trigger.txt"), { recursive: true });
  const from = { tag: "v1.0.0", commit: null, files: Object.keys(oldFiles()) };
  write(
    join(root, ".update", "state.json"),
    JSON.stringify({
      ...state(),
      phase: "installing",
      swap: { from, to: "v1.1.0", added: ["app/new-only.txt"], touched: true },
    }),
  );
  const fake = await github("v1.1.0");
  for (const attempt of [1, 2]) {
    const lines = await start(fake.api);
    assert.match(
      lines.join("\n"),
      /going back did not work/,
      `start ${attempt}`,
    );
    assert.deepEqual(fake.seen, [], "no update while it is stuck");
    assertMatch(state(), { phase: "restoring" });
    assert.match(state().attention, /Going back to v1\.0\.0 did not work/);
    assert.equal(existsSync(join(root, "zz", "trigger.txt.update-new")), false);
  }
  // Once the cause is gone, the next start finishes going back.
  rmSync(join(root, "zz"), { recursive: true });
  write(join(root, "zz", "trigger.txt"), "saved\n");
  const lines = await start(fake.api);
  await fake.close();
  assert.match(lines.join("\n"), /put the files of v1\.0\.0 back/);
  rmSync(join(root, "zz"), { recursive: true });
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(leftovers(), []);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.0.0" },
    held: { "v1.1.0": { tries: 1 } },
    attention: null,
  });
});

test("a failed build whose going back keeps failing leaves the old build to start, and a later start finishes going back without pnpm", async () => {
  makeRoot({ withState: true });
  const before = snapshot();
  const fake = await github("v1.1.0");
  const first = await start(fake.api, {
    env: pnpmEnv({
      UPDATE_TEST_FAIL: "1.1.0",
      UPDATE_TEST_BLOCK: "app/old-only.txt",
    }),
  });
  await fake.close();
  // The cause stays for one more start; neither start builds over the half restored folder.
  const offlineEnv = pnpmEnv({ UPDATE_TEST_PACKAGES_DOWN: "1" });
  const second = await start(down, { env: offlineEnv });
  for (const lines of [first, second]) {
    const text = lines.join("\n");
    assert.match(text, /going back did not work/);
    assert.doesNotMatch(
      text,
      /first start of|needs its packages and build again/,
    );
    assertMatch(state(), {
      phase: "restoring",
      failed: ["v1.1.0"],
      swap: { to: "v1.1.0", builtBack: true },
    });
    assert.match(state().attention, /Going back to v1\.0\.0 did not work/);
    // The old build is in place, so the site starts on it meanwhile; the saved file copies wait in .update/previous.
    assert.equal(read(".next/BUILD_ID"), "1.0.0");
    assert.deepEqual(modules(), ["dev-pkg", "stray"]);
    assert.equal(
      existsSync(join(root, ".update", "previous-node_modules")),
      false,
    );
    assert.equal(read(".update/previous/app/old-only.txt"), "only in 1.0.0\n");
  }
  assert.doesNotMatch(second.join("\n"), /installed the packages/);
  // Once the cause is gone, the next start puts 1.0.0 back whole, with GitHub and the registry unreachable.
  rmSync(join(root, "app", "old-only.txt"), { recursive: true });
  const next = await start(down, { env: offlineEnv });
  assert.match(next.join("\n"), /put the files of v1\.0\.0 back/);
  assert.doesNotMatch(next.join("\n"), /installed the packages|clean install/);
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(leftovers(), []);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assert.deepEqual(modules(), ["dev-pkg", "stray"]);
  assertMatch(state(), {
    phase: "idle",
    installed: { tag: "v1.0.0" },
    failed: ["v1.1.0"],
    swap: null,
    attention: null,
  });
});

test("a lock naming a live process that did not write it is taken over, and of two starts that find a stale lock one gives way", () => {
  root = mkdtempSync(join(tmpdir(), "update-run-"));
  const lock = join(root, "lock");
  const other = process.ppid;
  // What this test makes the other process's start time look like.
  const startedAt =
    (
      /** @type {string} */ time,
      /** @type {(() => void) | undefined} */ then,
    ) =>
    (/** @type {number} */ pid) => {
      if (pid !== other) return null;
      then?.();
      return time;
    };
  // The same pid, started at another time than the lock records: a new process that was given it.
  write(lock, `${other} 111 0`);
  assert.match(
    String(takeLock(lock, startedAt("222"))),
    new RegExp(`^${process.pid} - \\d+$`),
  );
  // Started when the lock records: the start that wrote it, still running.
  write(lock, `${other} 222 0`);
  assert.equal(takeLock(lock, startedAt("222")), null);
  // Another start takes the stale lock over just after this one read it: this one gives that lock back and leaves it alone.
  write(lock, `${other} 111 0`);
  const theirs = `${other} 333 1`;
  assert.equal(
    takeLock(
      lock,
      startedAt("222", () => writeFileSync(lock, theirs)),
    ),
    null,
  );
  assert.equal(read("lock"), theirs);
  assert.deepEqual(readdirSync(root), ["lock"]);
});

test(
  "on Linux the start time comes from /proc, and a start takes over a lock naming a reused pid",
  {
    skip:
      !existsSync("/proc/self/stat") &&
      "start times are read from Linux's /proc",
  },
  async () => {
    assert.match(String(processStart(process.pid)), /^\d+$/);
    makeRoot({ withState: true });
    write(join(root, ".update", "lock"), `${process.ppid} 1 0`);
    const lines = await start(down);
    assert.doesNotMatch(lines.join("\n"), /another start is updating/);
    assert.equal(existsSync(join(root, ".update", "lock")), false);
  },
);

test("a second start while one runs leaves the site alone; a lock left by a dead or old start is taken over", async () => {
  makeRoot({ withState: true });
  const lock = join(root, ".update", "lock");
  // Another live process holds it.
  write(lock, String(process.ppid));
  const fake = await github("v1.0.0");
  const held = await start(fake.api);
  assert.deepEqual(held, [
    "[update] another start is updating this site right now, so this one leaves it alone",
  ]);
  assert.deepEqual(fake.seen, []);
  // Half an hour without a sign of life: taken over.
  const old = new Date(Date.now() - 31 * minute);
  utimesSync(lock, old, old);
  assert.equal((await start(fake.api)).at(-1), "[update] v1.0.0 is up to date");
  assert.equal(existsSync(lock), false);
  // Two at once in one process.
  const both = await Promise.all([start(fake.api), start(fake.api)]);
  await fake.close();
  assert.ok(
    both
      .flat()
      .includes(
        "[update] another start is updating this site right now, so this one leaves it alone",
      ),
  );
  assert.ok(both.flat().includes("[update] v1.0.0 is up to date"));
});

test("settings are read as the site reads them, through the @next/env that pnpm puts beside next, and pnpm gets none of the .env values", () => {
  root = mkdtempSync(join(tmpdir(), "update-run-"));
  write(
    join(root, ".env"),
    'BASE=/srv/site\nDATABASE_PATH="  ${BASE}/site.db  "\nADMIN_SESSION_SECRET=session-secret-value\nPLAIN=just-a-plain-value\n',
  );
  write(join(root, ".env.local"), "GITHUB_TOKEN=token-from-env-local\n");
  // As pnpm lays them out: node_modules/next is a link into .pnpm, and @next/env sits beside the real next, not in node_modules.
  const store = join(root, "node_modules", ".pnpm", "next@16", "node_modules");
  write(join(store, "next", "package.json"), '{"name":"next"}');
  const realEnv = dirname(
    createRequire(
      realpathSync(
        join(here, "..", "..", "node_modules", "next", "package.json"),
      ),
    ).resolve("@next/env/package.json"),
  );
  cpSync(realEnv, join(store, "@next", "env"), { recursive: true });
  symlinkSync(
    join(store, "next"),
    join(root, "node_modules", "next"),
    "junction",
  );
  const script = `import { readSettings } from ${JSON.stringify(pathToFileURL(join(here, "run.mjs")).href)}
    const settings = await readSettings(${JSON.stringify(root)})
    console.log(JSON.stringify({ ...settings, env: Object.keys(settings.env) }))`;
  // A clean environment, as on the server: no DATABASE_PATH from the test setup.
  const child = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script],
    { env: cleanEnv(), encoding: "utf8" },
  );
  assert.equal(child.status, 0, child.stderr);
  const settings = JSON.parse(child.stdout);
  assert.equal(settings.databasePath, "/srv/site/site.db");
  assert.equal(settings.token, "token-from-env-local");
  assert.deepEqual(settings.secrets.toSorted(), [
    "session-secret-value",
    "token-from-env-local",
  ]);
  assert.ok(!settings.env.includes("GITHUB_TOKEN"));
  assert.ok(!settings.env.includes("ADMIN_SESSION_SECRET"));
  assert.equal(settings.note, "");
});

test("the first start, before any packages are installed, says so and reads .env on the next one", () => {
  root = mkdtempSync(join(tmpdir(), "update-run-"));
  // The updater alone in a folder with no node_modules, as on the server before the first install.
  const copy = join(root, "scripts", "update");
  mkdirSync(copy, { recursive: true });
  for (const path of updaterPaths().filter((path) =>
    path.startsWith("update/"),
  ))
    copyFileSync(join(here, "..", path), join(root, "scripts", path));
  write(join(root, ".env"), "DATABASE_PATH=/srv/site.db\n");
  const script = `import { readSettings } from ${JSON.stringify(pathToFileURL(join(copy, "run.mjs")).href)}
    console.log(JSON.stringify(await readSettings(${JSON.stringify(root)})))`;
  const child = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", script],
    { env: cleanEnv(), encoding: "utf8" },
  );
  assert.equal(child.status, 0, child.stderr);
  const { note, databasePath } = JSON.parse(child.stdout);
  assert.match(note, /^first start, the packages are not installed yet/);
  assert.doesNotMatch(note, /could not|Cannot find/);
  assert.equal(databasePath, undefined);
});

test("a damaged updater still lets the site start", () => {
  root = mkdtempSync(join(tmpdir(), "update-run-"));
  for (const name of [
    "update.mjs",
    "update/github.mjs",
    "update/tag.mjs",
    "update/tarball.mjs",
    "update/install.mjs",
  ]) {
    mkdirSync(dirname(join(root, "scripts", name)), { recursive: true });
    copyFileSync(join(here, "..", name), join(root, "scripts", name));
  }
  // As a kill halfway through writing the updater's files could leave it.
  write(
    join(root, "scripts", "update", "run.mjs"),
    'export { run } from "./gone.mjs"\n',
  );
  // A whole older updater waits in .update/previous, as after any good install. It runs only while an update is under way.
  for (const path of updaterPaths().filter((path) =>
    path.startsWith("update/"),
  )) {
    write(
      join(root, ".update", "previous", "scripts", path),
      readFileSync(join(here, "..", path)),
    );
  }
  for (const phase of [undefined, null, "idle", "something else"]) {
    write(join(root, ".update", "state.json"), JSON.stringify({ phase }));
    const child = spawnSync(
      process.execPath,
      ["--import", noNetwork, join(root, "scripts", "update.mjs")],
      { env: offline(), encoding: "utf8" },
    );
    assert.equal(child.status, 0, String(phase));
    assert.match(child.stdout, /^\[update\] stopped: /, String(phase));
    assert.ok(
      !child.stdout.includes("the copy saved before the update runs"),
      String(phase),
    );
  }
});

test("a kill at any step of writing a release, the updater's own files included, leaves a start that puts the old release back", () => {
  // The updater as it is, and a next release whose github.mjs needs a name only its own tag.mjs has.
  /** @type {Files} */
  const updater = Object.fromEntries(
    updaterPaths().map((path) => [
      `scripts/${path}`,
      readFileSync(join(here, "..", path), "utf8"),
    ]),
  );
  /** @type {Files} */
  const nextUpdater = {
    ...updater,
    "scripts/update/tag.mjs": `${updater["scripts/update/tag.mjs"]}\nexport const addedLater = 1\n`,
    "scripts/update/github.mjs": `import { addedLater } from "./tag.mjs"\n${updater["scripts/update/github.mjs"]}`,
  };
  const old = { ...oldFiles(), ...updater };
  const next = { ...newFiles(), ...nextUpdater };
  const env = offline();
  const realRename = fs.renameSync;
  // The updater imports renameSync by name; this swaps what that name points at.
  const setRename = (/** @type {typeof realRename} */ rename) => {
    Object.assign(fs, { renameSync: rename });
    syncBuiltinESMExports();
  };
  let fellBack = 0;
  let step = 1;
  for (; ; step++) {
    root = mkdtempSync(join(tmpdir(), "update-run-"));
    for (const [path, content] of Object.entries(old))
      write(join(root, path), content);
    write(join(root, "node_modules", "dev-pkg", "package.json"), "{}");
    write(join(root, ".next", "BUILD_ID"), "1.0.0");
    const from = { tag: "v1.0.0", commit: null, files: Object.keys(old) };
    write(
      join(root, ".update", "state.json"),
      JSON.stringify({
        installed: from,
        phase: "idle",
        swap: null,
        starts: [],
        failed: [],
      }),
    );
    const before = snapshot();
    // What run() does up to the build: the release in incoming, the old files saved, the state "swapping", then the files written.
    const incoming = join(root, ".update", "incoming");
    for (const [path, content] of Object.entries(next))
      write(join(incoming, path), content);
    const keep = keeper(root);
    const newList = filesIn(incoming);
    const added = backUp(root, from.files, newList, keep);
    write(
      join(root, ".update", "state.json"),
      JSON.stringify({
        installed: from,
        phase: "swapping",
        swap: { from, to: "v1.1.0", added },
        starts: [],
        failed: [],
      }),
    );
    // The kill: the step-th rename, which puts one file in place, never happens, nor anything after it.
    let renames = 0;
    setRename((...args) => {
      if (++renames === step) throw new Error("killed");
      return realRename(...args);
    });
    let killed = false;
    try {
      writeRelease(root, incoming, from.files, newList, keep);
    } catch {
      killed = true;
    } finally {
      setRename(realRename);
    }
    if (!killed) break;
    const child = spawnSync(
      process.execPath,
      ["--import", noNetwork, join(root, "scripts", "update.mjs")],
      { env, encoding: "utf8" },
    );
    assert.equal(child.status, 0, `step ${step}: ${child.stderr}`);
    assert.match(
      child.stdout,
      /put the files of v1\.0\.0 back/,
      `step ${step}`,
    );
    assert.ok(!child.stdout.includes("stopped"), `step ${step}`);
    assert.deepEqual(snapshot(), before, `step ${step}`);
    assertMatch(
      state(),
      { phase: "idle", installed: { tag: "v1.0.0" } },
      `step ${step}`,
    );
    if (child.stdout.includes("the updater does not load")) fellBack++;
    rmSync(root, { recursive: true, force: true });
  }
  // Every file of the release was a kill point, and at least one left an updater that only the saved copy could replace.
  assert.equal(
    step,
    Object.keys(next).filter((path) => !keeper(root)(path)).length + 1,
  );
  assert.ok(fellBack > 0);
});

test("GitHub down still lets the site start, and a first start makes the clean install", async () => {
  makeRoot();
  const before = snapshot();
  const lines = await start(down);
  assert.match(lines[0], /^\[update\] no update: /);
  assert.match(lines.join("\n"), /first start of v1\.0\.0 under the updater/);
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(modules(), [".modules.yaml", "prod-pkg"]);
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
  assertMatch(state(), { installed: { tag: "v1.0.0" }, phase: "idle" });
  assert.equal(
    existsSync(join(root, ".update", "previous-node_modules")),
    false,
  );
  assertNoSecrets(lines);
  // The next start has nothing more to do; with .next gone it builds again.
  const next = await start(down);
  assert.equal(next.length, 1);
  rmSync(join(root, ".next"), { recursive: true });
  const rebuilt = await start(down);
  assert.match(
    rebuilt.join("\n"),
    /v1\.0\.0 needs its packages and build again/,
  );
  assert.equal(read(".next/BUILD_ID"), "1.0.0");
});
