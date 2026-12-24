// Stand-ins for the updater's tests: GitHub's API and download server, a
// corepack whose pnpm only pretends, tags signed with a throwaway key, and
// archives made the way git archive makes them. Everything listens on
// 127.0.0.1 or runs in a temporary folder; nothing leaves this machine.
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { gzipSync } from "node:zlib";
import { gitObjectSha, treeId } from "./tag.mjs";

/** @typedef {Record<string, string | Buffer>} Files */

/** A throwaway RSA key, smaller than the owner's so the tests stay quick. */
export function throwawayKey() {
  return generateKeyPairSync("rsa", { modulusLength: 2048 });
}

/** One hashed subpacket: its length, type (0x80 marks it critical) and body. @param {number} type @param {Buffer} body */
export const subpacket = (type, body) =>
  Buffer.concat([Buffer.from([body.length + 1, type]), body]);
/** @param {number} value */
const seconds = (value) => {
  const bytes = Buffer.alloc(4);
  bytes.writeUInt32BE(value);
  return bytes;
};
/** A signature's expiry subpacket, in seconds after it was made. @param {number} value */
export const expiry = (value) => subpacket(3, seconds(value));

/**
 * An OpenPGP v4 RSA signature of text, armored as git stores it in a tag (RFC
 * 4880, 5.2.3). created is in seconds, null for none; extra goes in the hashed
 * subpackets after the creation time.
 * @param {string} text
 * @param {import("node:crypto").KeyObject} privateKey
 * @param {{ type?: number, hash?: number, created?: number | null, extra?: Buffer }} [options]
 */
export function pgpSign(
  text,
  privateKey,
  { type = 0, hash = 8, created = 1_796_536_759, extra = Buffer.alloc(0) } = {},
) {
  const hashed = Buffer.concat([
    created === null ? Buffer.alloc(0) : subpacket(2, seconds(created)),
    extra,
  ]);
  const head = Buffer.concat([
    Buffer.from([4, type, 1, hash, 0, hashed.length]),
    hashed,
  ]);
  const trailer = Buffer.alloc(6);
  trailer[0] = 4;
  trailer[1] = 0xff;
  trailer.writeUInt32BE(head.length, 2);
  const signed = Buffer.concat([Buffer.from(text), head, trailer]);
  const name =
    /** @type {Record<number, string>} */ ({
      2: "sha1",
      8: "sha256",
      10: "sha512",
    })[hash] ?? "sha256";
  let value = sign(name, signed, privateKey);
  while (value[0] === 0) value = value.subarray(1);
  const bits = value.length * 8 - Math.clz32(value[0]) + 24;
  const body = Buffer.concat([
    head,
    Buffer.from([0, 0]),
    createHash(name).update(signed).digest().subarray(0, 2),
    Buffer.from([bits >> 8, bits & 0xff]),
    value,
  ]);
  const header =
    body.length < 192
      ? Buffer.from([0xc2, body.length])
      : Buffer.from([
          0xc2,
          ((body.length - 192) >> 8) + 192,
          (body.length - 192) & 0xff,
        ]);
  const base64 = /** @type {string[]} */ (
    Buffer.concat([header, body])
      .toString("base64")
      .match(/.{1,64}/g)
  ).join("\n");
  return `-----BEGIN PGP SIGNATURE-----\n\n${base64}\n-----END PGP SIGNATURE-----\n`;
}

/** The text a signed tag carries before its signature. @param {string} tag @param {string} commit */
export const tagText = (tag, commit, message = tag) =>
  `object ${commit}\ntype commit\ntag ${tag}\ntagger Owner <owner@example.invalid> 1796536759 -0600\n\n${message}\n`;

/** The message of a release tag: its notes, then the tree of its files, as docs/README.md has the owner make it. @param {string} tag @param {Files} files */
export const releaseMessage = (tag, files) =>
  `${tag}\n\ntree ${treeId(treeOf(files))}`;

/** A made up commit id for a release. @param {string} tag */
export const commitOf = (tag) =>
  createHash("sha1").update(`commit ${tag}`).digest("hex");

export const mainHead = "1234abcd".repeat(5);

/**
 * Asserts actual holds everything expected does: objects by their keys, as
 * far down as expected goes; anything else equal.
 * @param {unknown} actual @param {unknown} expected @param {string} [message]
 */
export function assertMatch(actual, expected, message = "") {
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    assert.ok(
      actual && typeof actual === "object",
      `${message} is not an object: ${JSON.stringify(actual)}`,
    );
    for (const [key, value] of Object.entries(expected))
      assertMatch(
        /** @type {Record<string, unknown>} */ (actual)[key],
        value,
        `${message}.${key}`,
      );
  } else assert.deepEqual(actual, expected, message);
}

// ----- Archives -----

/** @param {number} value @param {number} length */
const octal = (value, length) =>
  `${value.toString(8).padStart(length - 1, "0")}\0`;

/** @typedef {{ name: string, content?: string | Buffer, type?: string, linkname?: string, mode?: number }} Entry */

/** One ustar entry with its header. @param {Entry} entry */
export function tarEntry({
  name,
  content = "",
  type = "0",
  linkname = "",
  mode = type === "5" ? 0o755 : 0o644,
}) {
  const data = Buffer.from(content);
  const header = Buffer.alloc(512);
  header.write(name, 0, 100);
  header.write(octal(mode, 8), 100);
  header.write(octal(0, 8), 108);
  header.write(octal(0, 8), 116);
  header.write(octal(data.length, 12), 124);
  header.write(octal(1_700_000_000, 12), 136);
  header.write("        ", 148);
  header.write(type, 156);
  header.write(linkname, 157, 100);
  header.write("ustar\u000000", 257);
  let sum = 0;
  for (const byte of header) sum += byte;
  header.write(`${octal(sum, 7)} `, 148);
  return Buffer.concat([
    header,
    data,
    Buffer.alloc((512 - (data.length % 512)) % 512),
  ]);
}

/** An archive the way GitHub makes one: every file under one top folder. Extra entries go in as they are. @param {string} commit @param {Files} files @param {Entry[]} [extra] */
export function archiveOf(commit, files, extra = []) {
  const top = `owner-site-${commit.slice(0, 7)}/`;
  return gzipSync(
    Buffer.concat([
      tarEntry({ name: top, type: "5" }),
      ...Object.entries(files).map(([path, content]) =>
        tarEntry({ name: `${top}${path}`, content }),
      ),
      ...extra.map(tarEntry),
      Buffer.alloc(1024),
    ]),
  );
}

/** The tree GitHub's API lists for a commit's files. @param {Files} files */
export const treeOf = (files) =>
  Object.entries(files).map(([path, content]) => ({
    path,
    mode: "100644",
    type: "blob",
    sha: gitObjectSha("blob", Buffer.from(content)),
  }));

// ----- GitHub -----

/** @param {import("node:http").Server} server @returns {Promise<string>} */
function listen(server) {
  // A test that fails before it closes the server must not keep the run alive.
  server.unref();
  return new Promise((done) =>
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      done(
        `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`,
      );
    }),
  );
}

/** @param {import("node:http").Server} server @returns {Promise<void>} */
const close = (server) => new Promise((done) => server.close(() => done()));

/** @typedef {{ tag: string, files: Files, signer: import("node:crypto").KeyObject, archive?: Buffer, text?: string }} Release */
/** @typedef {{ status: number, body?: unknown, headers?: Record<string, string> }} Answer */

/**
 * GitHub's API for one repository, and the download server it sends tarballs
 * on to. Each release has an annotated tag signed by its signer whose message
 * names the tree of its files, a commit on main and that tree's listing.
 * answer() replaces the reply to one path.
 * @param {string} repo @param {Release[]} releases @param {string | null} latest
 */
export async function fakeGitHub(repo, releases, latest) {
  /** @type {{ path: string, authorization?: string }[]} */
  const seen = [];
  /** @type {{ path: string, authorization?: string }[]} */
  const downloadsSeen = [];
  /** @type {Map<string, Answer>} */
  const answers = new Map();
  const byCommit = new Map(
    releases.map((release) => [commitOf(release.tag), release]),
  );

  const downloads = createServer((request, response) => {
    downloadsSeen.push({
      path: request.url ?? "",
      authorization: request.headers.authorization,
    });
    const release = byCommit.get((request.url ?? "").replace("/archive/", ""));
    if (!release) return void response.writeHead(404).end();
    response
      .writeHead(200, { "content-type": "application/x-gzip" })
      .end(release.archive ?? archiveOf(commitOf(release.tag), release.files));
  });
  const downloadsAt = await listen(downloads);

  const api = createServer((request, response) => {
    const path = request.url ?? "";
    seen.push({ path, authorization: request.headers.authorization });
    const reply = (/** @type {Answer} */ { status, body, headers }) =>
      void response
        .writeHead(status, { "content-type": "application/json", ...headers })
        .end(body === undefined ? "" : JSON.stringify(body));
    const given = answers.get(path);
    if (given) return reply(given);
    const base = `/repos/${repo}`;
    if (path === `${base}/releases/latest`)
      return reply(
        latest
          ? { status: 200, body: { tag_name: latest } }
          : { status: 404, body: {} },
      );
    if (path === `${base}/git/ref/heads/main`)
      return reply({
        status: 200,
        body: {
          ref: "refs/heads/main",
          object: { type: "commit", sha: mainHead },
        },
      });
    if (path.startsWith(`${base}/compare/${mainHead}...`))
      return reply({ status: 200, body: { status: "behind" } });
    for (const release of releases) {
      const commit = commitOf(release.tag);
      const text =
        release.text ??
        tagText(
          release.tag,
          commit,
          releaseMessage(release.tag, release.files),
        );
      const signature = pgpSign(text, release.signer);
      const sha = gitObjectSha("tag", text + signature);
      const treeSha = treeId(treeOf(release.files));
      if (path === `${base}/git/ref/tags/${release.tag}`)
        return reply({
          status: 200,
          body: {
            ref: `refs/tags/${release.tag}`,
            object: { type: "tag", sha },
          },
        });
      if (path === `${base}/git/tags/${sha}`) {
        return reply({
          status: 200,
          body: {
            sha,
            tag: release.tag,
            verification: {
              verified: true,
              reason: "valid",
              payload: text,
              signature,
            },
          },
        });
      }
      if (path === `${base}/git/trees/${treeSha}?recursive=1`)
        return reply({
          status: 200,
          body: { sha: treeSha, truncated: false, tree: treeOf(release.files) },
        });
      if (path === `${base}/tarball/${commit}`)
        return reply({
          status: 302,
          headers: { location: `${downloadsAt}/archive/${commit}` },
        });
    }
    reply({ status: 404, body: { message: "Not Found" } });
  });
  const apiAt = await listen(api);

  return {
    api: apiAt,
    seen,
    downloadsSeen,
    /** @param {string} path @param {Answer} reply */
    answer: (path, reply) => void answers.set(`/repos/${repo}${path}`, reply),
    close: () => Promise.all([close(api), close(downloads)]),
  };
}

// ----- pnpm -----

// What the fake pnpm does with the commands the updater runs. A test steers it
// with UPDATE_TEST_PACKAGES_DOWN (every package download fails, as in an
// outage) and UPDATE_TEST_AUDIT ("high" finds an advisory, "down" gets no
// answer from the registry); UPDATE_TEST_PNPM_LOG lists every call.
const fakePnpmScript = `import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
const [tool, command, ...rest] = process.argv.slice(2)
if (process.env.UPDATE_TEST_PNPM_LOG) appendFileSync(process.env.UPDATE_TEST_PNPM_LOG, JSON.stringify({ cwd: process.cwd(), args: [tool, command, ...rest] }) + "\\n")
const fail = (text) => {
  console.error(text)
  process.exit(1)
}
if (tool !== "pnpm") fail("this corepack only runs pnpm")
const pkg = JSON.parse(readFileSync("package.json", "utf8"))
const names = (field) => Object.keys(pkg[field] ?? {})
const run = (script) => process.exit(spawnSync(pkg.scripts[script], { shell: true, stdio: "inherit" }).status ?? 1)
if (command === "install") {
  if (rest.join(" ") !== "--frozen-lockfile --prod=false") fail("unexpected install " + rest.join(" "))
  if (!existsSync("pnpm-lock.yaml")) fail(" ERR_PNPM_NO_LOCKFILE  Cannot install with frozen-lockfile because pnpm-lock.yaml is absent")
  if (process.env.UPDATE_TEST_PACKAGES_DOWN) fail(" ERR_PNPM_META_FETCH_FAIL  GET http://127.0.0.1:9/prod-pkg: request failed, reason: connect ECONNREFUSED 127.0.0.1:9")
  rmSync("node_modules", { recursive: true, force: true })
  for (const name of [...names("dependencies"), ...names("devDependencies")]) {
    mkdirSync("node_modules/" + name, { recursive: true })
    writeFileSync("node_modules/" + name + "/package.json", "{}")
  }
  writeFileSync("node_modules/.modules.yaml", "")
} else if (command === "prune") {
  if (rest.join(" ") !== "--prod --ignore-scripts") fail("unexpected prune " + rest.join(" "))
  for (const name of names("devDependencies")) rmSync("node_modules/" + name, { recursive: true, force: true })
} else if (command === "audit") {
  if (rest.join(" ") !== "--audit-level high") fail("unexpected audit " + rest.join(" "))
  if (!existsSync("pnpm-lock.yaml")) fail(" ERR_PNPM_AUDIT_NO_LOCKFILE  No pnpm-lock.yaml found")
  if (process.env.UPDATE_TEST_AUDIT === "down") fail(" ECONNREFUSED  request to http://127.0.0.1:9/-/npm/v1/security/audits failed, reason: connect ECONNREFUSED 127.0.0.1:9")
  if (process.env.UPDATE_TEST_AUDIT === "high") fail("1 vulnerabilities found\\nSeverity: 1 high")
  console.log("No known vulnerabilities found")
} else if (command === "build") run("build")
else if (command === "run") run(rest[0])
else fail("unexpected command " + command)
`;

/**
 * A folder holding a corepack that runs the fake pnpm above, and env(), an
 * environment that finds it first. Remove it with close().
 */
export function fakePnpm() {
  const bin = mkdtempSync(join(tmpdir(), "update-pnpm-"));
  const log = join(bin, "calls.jsonl");
  writeFileSync(join(bin, "fake-pnpm.mjs"), fakePnpmScript);
  writeFileSync(
    join(bin, "corepack.cmd"),
    `@"${process.execPath}" "%~dp0fake-pnpm.mjs" %*\r\n`,
  );
  writeFileSync(
    join(bin, "corepack"),
    `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/fake-pnpm.mjs" "$@"\n`,
  );
  chmodSync(join(bin, "corepack"), 0o755);
  return {
    /** process.env (or base) with the fake corepack first on the path, and extra. @param {Record<string, string>} [extra] @param {NodeJS.ProcessEnv} [base] */
    env(extra = {}, base = process.env) {
      // Windows spells it Path; two spellings in one environment would leave either to win.
      const key =
        Object.keys(base).find((name) => name.toUpperCase() === "PATH") ??
        "PATH";
      return /** @type {NodeJS.ProcessEnv} */ ({
        ...base,
        [key]: `${bin}${delimiter}${base[key] ?? ""}`,
        UPDATE_TEST_PNPM_LOG: log,
        ...extra,
      });
    },
    /** Every call so far, with the folder it ran in. @returns {{ cwd: string, args: string[] }[]} */
    calls() {
      try {
        return readFileSync(log, "utf8")
          .trim()
          .split("\n")
          .filter(Boolean)
          .map((line) => JSON.parse(line));
      } catch {
        return [];
      }
    },
    reset: () => rmSync(log, { force: true }),
    close: () => rmSync(bin, { recursive: true, force: true }),
  };
}

/**
 * package.json and pnpm-lock.yaml of a site at version, with one package the
 * site needs and one only its build needs.
 * @param {string} version
 */
export const project = (version) => ({
  "package.json": `${JSON.stringify({ name: "site", version, private: true, scripts: { build: "node build.mjs" }, dependencies: { "prod-pkg": "1.0.0" }, devDependencies: { "dev-pkg": "1.0.0" } }, null, 2)}\n`,
  "pnpm-lock.yaml": `lockfileVersion: '9.0'\n`,
});
