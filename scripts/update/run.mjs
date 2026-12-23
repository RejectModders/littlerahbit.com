// The start itself, run by scripts/update.mjs: recover from an unfinished
// update or a crash loop, check GitHub for a newer release and install it, and
// build when the site needs it (a first start, a release put in by hand, or a
// build that did not finish). Every option is passed in, so the tests can run
// it against a site folder, GitHub and pnpm of their own.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { filesIn, gitHub } from "./github.mjs";
import {
  backUp,
  dropAside,
  hideValues,
  keeper,
  plainPath,
  pnpm,
  putBack,
  readState,
  restore,
  secretName,
  setAside,
  sizeOf,
  writeRelease,
  writeState,
} from "./install.mjs";
import { isNewer, parseVersion, printable } from "./tag.mjs";

const minute = 60_000;
const crashWindow = 15 * minute;
// Starts count toward a crash loop only when each comes this soon after the one before.
const loopGapMs = 3 * minute;
const checkMs = 2 * minute;
// A release rolled back for a cause that may pass (a crash loop, a kill, the
// network) waits this long before another try, and is failed for good at the third.
const holdMs = 6 * 60 * minute;
const tries = 3;
// Clean installs of one version tried in a row before the start gives up and asks for help.
const builds = 3;
// A lock older than this was left by a start that died.
const lockMs = 30 * minute;

/** Site folders a run in this process is working on. */
const busy = new Set();

/** An error in words, with its cause, since fetch only says "fetch failed". @param {unknown} error @returns {string} */
const reason = (error) => {
  if (!(error instanceof Error)) return String(error);
  const cause = /** @type {{ code?: string, message?: string } | undefined} */ (
    error.cause
  );
  return cause
    ? `${error.message} (${cause.code ?? cause.message})`
    : error.message;
};

/** @param {string} path */
const freeBytes = (path) => {
  const disk = statfsSync(path);
  return disk.bavail * disk.bsize;
};

/**
 * When a process started, in the kernel's ticks since boot, from Linux's
 * /proc; null elsewhere. Two processes that had the same pid differ here.
 * @param {number} pid
 * @returns {string | null}
 */
export function processStart(pid) {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    // The fields after the name in brackets, from the third on; the 22nd is the start time.
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] ?? null;
  } catch {
    return null;
  }
}

/**
 * Whether the start that wrote lock (its pid, start time and the moment it
 * took the lock) still holds it: younger than half an hour, a process with
 * that pid alive and not this one (a container restart reuses low pids), and
 * where start times can be read, the same process rather than a new one that
 * was given the pid.
 * @param {string} lock @param {string} text @param {(pid: number) => string | null} startOf
 */
function held(lock, text, startOf) {
  const [word, started] = text.split(" ");
  const pid = Number(word);
  if (
    Date.now() - statSync(lock).mtimeMs >= lockMs ||
    !Number.isSafeInteger(pid) ||
    pid <= 0 ||
    pid === process.pid
  )
    return false;
  try {
    process.kill(pid, 0);
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code !== "EPERM")
      return false;
  }
  if (!started || started === "-") return true;
  const now = startOf(pid);
  return now === null || now === started;
}

/**
 * Takes .update/lock for this process and returns what it wrote, or null when
 * another start holds it. A stale lock is renamed to a name of this process's
 * own before it goes, so when two starts find it stale at once only one
 * removes it, and the other gives back a fresh lock it moved by mistake.
 * @param {string} lock
 * @param {(pid: number) => string | null} [startOf] for the tests
 */
export function takeLock(lock, startOf = processStart) {
  const mine = `${process.pid} ${startOf(process.pid) ?? "-"} ${Date.now()}`;
  for (let i = 0; i < 3; i++) {
    try {
      writeFileSync(lock, mine, { flag: "wx" });
      return mine;
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code !== "EEXIST")
        throw error;
    }
    let seen = "";
    try {
      seen = readFileSync(lock, "utf8");
      if (held(lock, seen, startOf)) return null;
    } catch {
      continue;
    }
    const aside = `${lock}.${process.pid}`;
    try {
      renameSync(lock, aside);
    } catch {
      continue;
    }
    if (readFileSync(aside, "utf8") === seen) rmSync(aside, { force: true });
    else {
      // shortcut: with three or more starts at once, this can still put one lock over another; only one start runs at a time in the container.
      renameSync(aside, lock);
      return null;
    }
  }
  return null;
}

/**
 * GITHUB_TOKEN and DATABASE_PATH as the site reads them: the environment
 * first, then the .env files through Next's own loader, so `${VAR}` expands the
 * same way. Also the values of secret-looking settings from those files, never
 * to be logged, and the environment before the files were read, which pnpm
 * gets. Without the loader (node_modules gone) the environment alone.
 * @param {string} root
 */
export async function readSettings(root) {
  const env = { ...process.env };
  /** @type {Record<string, string | undefined>} */
  let combined = env;
  /** @type {string[]} */
  let secrets = [];
  let note = "";
  try {
    // pnpm puts @next/env beside next, not in the site's node_modules, so it is found from next's own folder.
    const { loadEnvConfig } = createRequire(
      realpathSync(join(root, "node_modules", "next", "package.json")),
    )("@next/env");
    const loaded = loadEnvConfig(root, false, { info() {}, error() {} }, true);
    combined = loaded.combinedEnv;
    secrets = Object.entries(loaded.parsedEnv ?? {}).flatMap(([name, value]) =>
      secretName.test(name) && value ? [value] : [],
    );
  } catch (error) {
    // No node_modules yet is the first start after unpacking a release: say so plainly, and that the next start reads .env.
    note = ["ENOENT", "MODULE_NOT_FOUND"].includes(
      String(/** @type {{ code?: string }} */ (error).code),
    )
      ? "first start, the packages are not installed yet, so the .env files are not read this time (only the environment); the next start reads them"
      : `could not read the .env files (${reason(error)}), so only the environment counts`;
  }
  return {
    env,
    token: combined.GITHUB_TOKEN || undefined,
    databasePath: combined.DATABASE_PATH?.trim() || undefined,
    secrets,
    note,
  };
}

/**
 * @typedef {{ tag: string, commit: string | null, files: string[] | null, at?: number }} Installed
 * @typedef {{
 *   installed: Installed | null,
 *   phase: "idle" | "swapping" | "installing" | "restoring",
 *   swap: { from: Installed, to: string, added: string[], touched?: boolean, builtBack?: boolean } | null,
 *   starts: number[],
 *   failed: string[],
 *   held: Record<string, { until: number, tries: number }>,
 *   build: { tag: string, attempts: number } | null,
 *   building?: boolean,
 *   needsBuild?: boolean,
 *   attention?: string | null,
 *   lastCheck?: { at: string, result: string },
 * }} State
 */

/**
 * @param {{
 *   root: string,
 *   api: string,
 *   repo: string,
 *   token?: string,
 *   secrets?: string[],
 *   databasePath?: string,
 *   env?: NodeJS.ProcessEnv,
 *   now?: () => number,
 *   log?: (line: string) => void,
 *   free?: (path: string) => number,
 *   key: import("node:crypto").KeyObject,
 * }} options key is the release key; secrets are values (from .env) never to log; env, now, log and free are for the tests
 */
export async function run({
  root,
  api,
  repo,
  token,
  secrets = [],
  databasePath,
  env = process.env,
  now = Date.now,
  log = console.log,
  free = freeBytes,
  key,
}) {
  /** @param {string} text */
  const hide = (text) => hideValues(text, [token, ...secrets]);
  // pnpm's output goes on indented lines, so nothing it prints can pass for a line of ours.
  const say = (/** @type {string} */ line) =>
    log(`[update] ${hide(line).split("\n").map(printable).join("\n  ")}`);
  /** What the state file keeps of a result: its first line and the last two of any output, cleaned and short. @param {string} text */
  const brief = (text) => {
    const lines = hide(text)
      .split("\n")
      .map((line) => printable(line).trim())
      .filter(Boolean);
    return (lines.length > 3 ? [lines[0], ...lines.slice(-2)] : lines)
      .join(" / ")
      .slice(0, 300);
  };

  const dir = join(root, ".update");
  mkdirSync(dir, { recursive: true });
  const lock = join(dir, "lock");
  const mine = busy.has(dir) ? null : takeLock(lock);
  if (!mine)
    return say(
      "another start is updating this site right now, so this one leaves it alone",
    );
  busy.add(dir);
  try {
    await start();
  } finally {
    busy.delete(dir);
    // Only while it is still this start's: one that ran past the half hour may have lost it to another.
    try {
      if (readFileSync(lock, "utf8") === mine) rmSync(lock, { force: true });
    } catch {}
  }

  async function start() {
    const incoming = join(dir, "incoming");
    const keep = keeper(root, databasePath);
    // pnpm's usual store, as scripts/start-panel.sh uses, so either can install over what the other left: pnpm stops at a node_modules from another store.
    const pnpmEnv = {
      ...env,
      COREPACK_ENABLE_DOWNLOAD_PROMPT: "0",
      npm_config_update_notifier: "false",
    };
    const running = () =>
      `v${JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version}`;
    // The lock shows it is alive while pnpm runs, which can take longer than the lock's half hour.
    const touch = () => utimesSync(lock, new Date(), new Date());

    /** @type {State} */
    const state = {
      installed: null,
      phase: "idle",
      swap: null,
      starts: [],
      failed: [],
      held: {},
      build: null,
      ...readState(dir),
    };
    if (!Array.isArray(state.failed)) state.failed = [];
    if (!Array.isArray(state.starts)) state.starts = [];
    if (
      !state.held ||
      typeof state.held !== "object" ||
      Array.isArray(state.held)
    )
      state.held = {};
    state.attention = null;
    const save = () => writeState(dir, state);
    // What a killed run may have left: a download.
    rmSync(incoming, { recursive: true, force: true });

    /** As scripts/start-panel.sh: every package from the lockfile, the build, then the dev packages go. */
    async function build() {
      const options = { cwd: root, env: pnpmEnv, hide: [token, ...secrets] };
      touch();
      try {
        await pnpm(["install", "--frozen-lockfile", "--prod=false"], {
          ...options,
          minutes: 15,
        });
      } catch (error) {
        // The registry or the network, not the release.
        throw Object.assign(/** @type {Error} */ (error), { retry: true });
      }
      say("installed the packages from the lockfile");
      touch();
      await pnpm(["build"], { ...options, minutes: 20 });
      say("built the site");
      touch();
      try {
        await pnpm(["prune", "--prod", "--ignore-scripts"], {
          ...options,
          minutes: 5,
        });
      } catch (error) {
        // Nothing the release decides: the disk, or a kill.
        throw Object.assign(/** @type {Error} */ (error), { retry: true });
      }
      say("removed the dev packages");
    }

    /** Failed for good, or held for a later try when the cause may pass. @param {string} tag @param {boolean} retry */
    function mark(tag, retry) {
      const tried = (state.held[tag]?.tries ?? 0) + 1;
      if (retry && tried < tries) {
        state.held[tag] = { until: now() + holdMs, tries: tried };
        return `${tag} is tried again after ${new Date(now() + holdMs).toISOString().slice(0, 16)} UTC`;
      }
      state.failed = [...new Set([...state.failed, tag])];
      delete state.held[tag];
      return `marked ${tag} failed`;
    }

    /**
     * Puts the files, node_modules and .next of the version before the swap
     * back. Only renames and copies, so it needs no network; a build follows
     * at the end of the start if node_modules or .next could not come back.
     * @param {boolean} retry
     */
    function rollBack(retry) {
      const swap = state.swap;
      if (!swap) {
        state.phase = "idle";
        return save();
      }
      let marked = `${swap.to} was marked before`;
      if (state.phase !== "restoring") {
        marked = mark(swap.to, retry);
        state.phase = "restoring";
        save();
      }
      // node_modules and .next first: if the files cannot come back (a full disk), the old build still starts while every start tries again.
      if (swap.builtBack === undefined) {
        swap.builtBack = putBack(root);
        save();
      }
      restore(root, swap.added, keep);
      Object.assign(state, {
        installed: swap.from,
        swap: null,
        starts: [],
        phase: "idle",
        needsBuild: Boolean(
          state.needsBuild || (swap.touched && !swap.builtBack),
        ),
      });
      save();
      say(`put the files of ${swap.from.tag} back and ${marked}`);
    }

    /** The files of the release running, from state or else from its own signed tag. @param {ReturnType<typeof gitHub>} gh @param {string} current */
    async function runningFiles(gh, current) {
      if (
        state.installed?.tag === current &&
        Array.isArray(state.installed.files)
      )
        return state.installed.files;
      const entries = await gh.files((await gh.signedTag(current)).tree);
      return entries
        .filter((entry) => entry.type === "blob")
        .map((entry) => entry.path);
    }

    /** @returns {Promise<string>} what happened, for the log and the state file */
    async function update() {
      const current = running();
      const gh = gitHub({
        api,
        repo,
        token,
        key,
        signal: AbortSignal.timeout(checkMs),
      });
      const tag = await gh.latest();
      if (!tag) return "no release on GitHub";
      if (!parseVersion(tag))
        return `the latest release ${JSON.stringify(tag)} is not a vX.Y.Z tag, so it was not installed`;
      if (!isNewer(tag, current)) return `${current} is up to date`;
      if (state.failed.includes(tag))
        return `${tag} failed before and is skipped (remove it from "failed" in .update/state.json to try again)`;
      const hold = state.held[tag];
      if (hold && hold.until > now())
        return `${tag} was rolled back and waits until ${new Date(hold.until).toISOString().slice(0, 16)} UTC before another try`;
      say(`found ${tag}, checking it`);
      const { commit, tree } = await gh.signedTag(tag);
      say(
        `${tag} is signed with the release key and names commit ${commit.slice(0, 7)} and tree ${tree.slice(0, 7)}`,
      );
      await gh.onMain(tag, commit);
      say(`commit ${commit.slice(0, 7)} is on main`);
      const oldFiles = await runningFiles(gh, current);
      if (!oldFiles.every(plainPath))
        throw new Error(
          `the file list of ${current} holds a path that is not plain`,
        );

      rmSync(incoming, { recursive: true, force: true });
      await gitHub({ api, repo, token, key }).download(commit, incoming, tree);
      say(
        "downloaded the release, and its files are the tree the signed tag names",
      );
      const version = JSON.parse(
        readFileSync(join(incoming, "package.json"), "utf8"),
      ).version;
      if (`v${version}` !== tag)
        throw new Error(
          `package.json of ${tag} says ${JSON.stringify(printable(version).slice(0, 40))}`,
        );
      // pnpm looks for pnpm-workspace.yaml in every folder above the one it runs
      // in and reads the lockfile it finds there, so the audit could check the
      // running version's lockfile instead of the new release's.
      for (let folder = incoming; ; folder = dirname(folder)) {
        if (existsSync(join(folder, "pnpm-workspace.yaml")))
          throw new Error(
            `there is a pnpm-workspace.yaml in ${JSON.stringify(folder)}, so pnpm could audit another lockfile than the one of ${tag}`,
          );
        if (dirname(folder) === folder) break;
      }
      touch();
      try {
        // pnpm audit reads only the lockfile, so nothing is installed for it; a registry that does not answer fails it.
        await pnpm(["audit", "--audit-level", "high"], {
          cwd: incoming,
          env: pnpmEnv,
          minutes: 2,
          hide: [token, ...secrets],
        });
      } catch (error) {
        throw new Error(
          `pnpm audit did not pass, so ${tag} waits for the next start: ${reason(error)}`,
        );
      }
      say(`the lockfile of ${tag} has no high or critical advisory`);
      // Room for the old files, a new node_modules with what pnpm adds to its store, and a new build beside the old ones.
      const needed =
        2 * sizeOf(incoming) +
        2 * sizeOf(join(root, "node_modules")) +
        sizeOf(join(root, ".next"));
      const left = free(root);
      if (left < needed)
        throw new Error(
          `${tag} needs about ${Math.ceil(needed / 2 ** 20)} MB free on the disk and there are ${Math.floor(left / 2 ** 20)} MB, so it waits for the next start`,
        );

      // The swap. Until state says "swapping" nothing in the site folder has changed.
      const newFiles = filesIn(incoming);
      dropAside(root);
      state.swap = null;
      save();
      const added = backUp(root, oldFiles, newFiles, keep);
      state.swap = {
        from: {
          tag: current,
          commit: state.installed?.commit ?? null,
          files: oldFiles,
        },
        to: tag,
        added,
      };
      state.phase = "swapping";
      save();
      try {
        writeRelease(root, incoming, oldFiles, newFiles, keep);
        state.phase = "installing";
        state.swap.touched = true;
        save();
        say(
          `swapped the files of ${current} for ${tag}, the old ones are in .update/previous`,
        );
        setAside(root);
        await build();
      } catch (error) {
        say(`${tag} did not install: ${reason(error)}`);
        // Only a build that ran and failed is the release's own fault; anything else may pass another time.
        rollBack(/** @type {{ retry?: boolean }} */ (error)?.retry !== false);
        return `${tag} did not install, ${current} is back`;
      } finally {
        rmSync(incoming, { recursive: true, force: true });
      }
      // A hold stays until the 15 minutes after this install pass cleanly, so a release that keeps crashing is failed at the third rollback.
      Object.assign(state, {
        installed: { tag, commit, files: newFiles, at: now() },
        phase: "idle",
        starts: [now()],
        needsBuild: false,
        build: null,
      });
      save();
      return `installed ${tag}`;
    }

    /** The install and the build for the version in package.json, at most three times in a row. @param {string} current */
    async function rebuild(current) {
      const attempts = state.build?.tag === current ? state.build.attempts : 0;
      if (attempts >= builds) {
        state.attention = `The clean install of ${current} failed ${attempts} times in a row, so the site starts with what is there. Fix the cause (the console has the details), then remove "build" from .update/state.json and restart.`;
        say(
          `the clean install of ${current} failed ${attempts} times in a row and is not tried again until "build" is removed from .update/state.json`,
        );
        return save();
      }
      say(
        state.installed?.tag === current
          ? `${current} needs its packages and build again, installing and building`
          : `first start of ${current} under the updater, installing the packages and building`,
      );
      // What a swap kept aside belongs to the version before; this build sets aside its own.
      dropAside(root);
      Object.assign(state, {
        swap: null,
        build: { tag: current, attempts: attempts + 1 },
        building: true,
      });
      save();
      try {
        setAside(root);
        await build();
        dropAside(root);
        if (state.installed?.tag !== current)
          state.installed = { tag: current, commit: null, files: null };
        Object.assign(state, {
          building: false,
          needsBuild: false,
          build: null,
        });
      } catch (error) {
        say(`the clean install failed: ${reason(error)}`);
        putBack(root);
        state.building = false;
        state.attention = `The clean install of ${current} failed (try ${attempts + 1} of ${builds}), so the site starts with what was there before. The next start tries again.`;
      }
      save();
    }

    // Undo what a kill left half done: a build first, then a swap; else count crash-loop starts.
    let stuck = false;
    /** Going back failed: the swap, .update/previous and the saved node_modules and .next stay for the next start to try again. @param {unknown} error */
    const goingBackFailed = (error) => {
      stuck = true;
      say(
        `going back did not work: ${reason(error)}. Every start tries again, and no update is installed until it works`,
      );
      state.attention = brief(
        `Going back to ${state.swap?.from.tag ?? "the version before"} did not work: ${reason(error)}`,
      );
      save();
    };
    try {
      if (state.building) {
        say(
          "a build did not finish, putting the node_modules and .next from before it back",
        );
        putBack(root);
        state.building = false;
        save();
      }
      if (state.phase !== "idle") {
        say(
          `the update to ${state.swap?.to ?? "a new release"} did not finish, going back`,
        );
        rollBack(true);
      } else if (state.swap) {
        if (
          state.installed?.tag !== state.swap.to ||
          now() - (state.installed.at ?? 0) >= crashWindow
        ) {
          // The 15 minutes are over: the new version stays, what was kept to go back goes, and so does any hold on it.
          delete state.held[state.swap.to];
          state.swap = null;
          dropAside(root);
          save();
        } else {
          state.starts = [...state.starts, now()];
          save();
          // The install's own start, then each start soon after the one before; restarts minutes apart are not a crash loop.
          const loops = state.starts.filter(
            (at, index) =>
              index === 0 || at - state.starts[index - 1] <= loopGapMs,
          ).length;
          if (loops >= 3) {
            say(
              `${state.swap.to} started ${loops} times in quick succession within 15 minutes of its install, going back`,
            );
            rollBack(true);
          }
        }
      }
    } catch (error) {
      goingBackFailed(error);
    }

    let result = "no update: going back did not work, see the console";
    if (!stuck) {
      try {
        result = await update();
      } catch (error) {
        result = `no update: ${reason(error)}`;
        rmSync(incoming, { recursive: true, force: true });
        // An install whose build failed and whose going back failed too: the same as above, never a build over a half restored folder.
        if (state.phase !== "idle") goingBackFailed(error);
      }
    }
    say(result);
    state.lastCheck = {
      at: new Date(now()).toISOString(),
      result: brief(result),
    };
    save();

    // The first start under the updater, a release put in by hand, a rollback
    // that could not bring node_modules or .next back, or either one missing.
    // Not while going back is stuck: what it still has to put back is set aside.
    const current = running();
    const missing =
      !existsSync(join(root, "node_modules")) ||
      !existsSync(join(root, ".next", "BUILD_ID"));
    if (
      !stuck &&
      (missing || state.installed?.tag !== current || state.needsBuild)
    )
      await rebuild(current);
  }
}
