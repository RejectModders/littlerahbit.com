import assert from "node:assert/strict";
import { createPublicKey } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";
import { gitHub, treeOfFolder } from "./github.mjs";
import { readReleaseKey, treeId } from "./tag.mjs";
import { unpackTarball } from "./tarball.mjs";
import {
  archiveOf,
  commitOf,
  fakeGitHub,
  mainHead,
  throwawayKey,
  treeOf,
} from "./test-helpers.mjs";

const here = (/** @type {string} */ name) =>
  fileURLToPath(new URL(name, import.meta.url));
const repo = "owner/site";
const key = throwawayKey();
const releaseKey = readReleaseKey(here("release-key.pem"));
const files = {
  "package.json": '{"version":"3.0.0"}\n',
  "app/page.tsx": "export default 1\n",
};
/** @type {import("./test-helpers.mjs").Release} */
const release = { tag: "v3.0.0", files, signer: key.privateKey };
const commit = commitOf("v3.0.0");
const tree = treeId(treeOf(files));
// A tag made by git tag -s with a tree line, its throwaway key and git archive of it.
const made = JSON.parse(
  readFileSync(here("fixtures/v1.2.3-tree-tag.json"), "utf8"),
);

/** @type {Awaited<ReturnType<typeof fakeGitHub>>} */
let fake;
let dir = "";
beforeEach(async () => {
  fake = await fakeGitHub(repo, [release], "v3.0.0");
  dir = mkdtempSync(join(tmpdir(), "update-github-"));
});
afterEach(async () => {
  await fake.close();
  rmSync(dir, { recursive: true, force: true });
});

const client = () => gitHub({ api: fake.api, repo, key: key.publicKey });

test("the real v1.0.4 tag's signature holds as GitHub serves it, but it names no tree, so it is refused", async () => {
  const real = JSON.parse(
    readFileSync(here("fixtures/v1.0.4-tag.json"), "utf8"),
  );
  fake.answer("/git/ref/tags/v1.0.4", { status: 200, body: real.ref });
  fake.answer(`/git/tags/${real.ref.object.sha}`, {
    status: 200,
    body: real.tag,
  });
  await assert.rejects(
    gitHub({ api: fake.api, repo, key: releaseKey }).signedTag("v1.0.4"),
    /The signed text of v1\.0\.4 names no tree/,
  );
});

test("a tag made by git tag -s with a tree line passes, and git archive of it is that tree, executable bit and all", async () => {
  fake.answer("/git/ref/tags/v1.2.3", { status: 200, body: made.ref });
  fake.answer(`/git/tags/${made.ref.object.sha}`, {
    status: 200,
    body: made.tag,
  });
  assert.deepEqual(
    await gitHub({
      api: fake.api,
      repo,
      key: createPublicKey(made.key),
    }).signedTag("v1.2.3"),
    { commit: made.commit, tree: made.tree },
  );
  // Unpacked as the updater does: scripts/run.sh comes back executable.
  const dest = join(dir, "made");
  mkdirSync(dest);
  const executable = await unpackTarball(
    Readable.from([Buffer.from(made.archive, "base64")]),
    dest,
  );
  assert.deepEqual(
    [...executable].filter(([, runs]) => runs),
    [["scripts/run.sh", true]],
  );
  assert.equal(treeOfFolder(dest, executable), made.tree);
  // The same files without the executable bit are another tree.
  assert.notEqual(treeOfFolder(dest, new Map()), made.tree);
});

test("a signed tag on main is followed to its commit and tree, asked for by exact refs", async () => {
  const gh = client();
  assert.equal(await gh.latest(), "v3.0.0");
  assert.deepEqual(await gh.signedTag("v3.0.0"), { commit, tree });
  await gh.onMain("v3.0.0", commit);
  const paths = fake.seen.map((request) => request.path);
  assert.ok(paths.includes(`/repos/${repo}/git/ref/tags/v3.0.0`));
  assert.ok(paths.includes(`/repos/${repo}/git/ref/tags/main`));
  assert.ok(paths.includes(`/repos/${repo}/compare/${mainHead}...${commit}`));
});

test("the release key decides, whatever GitHub says", async () => {
  await assert.rejects(
    gitHub({ api: fake.api, repo, key: releaseKey }).signedTag("v3.0.0"),
    /is not the release key's/,
  );
});

test("a lightweight tag, an unverified one or another ref is refused", async () => {
  fake.answer("/git/ref/tags/v3.0.0", {
    status: 200,
    body: { ref: "refs/tags/v3.0.0", object: { type: "commit", sha: commit } },
  });
  await assert.rejects(client().signedTag("v3.0.0"), /is not an annotated tag/);
  fake.answer("/git/ref/tags/v3.0.0", {
    status: 200,
    body: { ref: "refs/heads/v3.0.0", object: { type: "tag", sha: commit } },
  });
  await assert.rejects(client().signedTag("v3.0.0"), /another ref/);
  fake.answer("/git/ref/tags/v3.0.0", { status: 404, body: {} });
  await assert.rejects(client().signedTag("v3.0.0"), /GitHub answered 404/);
});

test("GitHub's verified flag must hold too", async () => {
  const ref = await (
    await fetch(`${fake.api}/repos/${repo}/git/ref/tags/v3.0.0`)
  ).json();
  const object = await (
    await fetch(`${fake.api}/repos/${repo}/git/tags/${ref.object.sha}`)
  ).json();
  fake.answer(`/git/tags/${ref.object.sha}`, {
    status: 200,
    body: {
      ...object,
      verification: {
        ...object.verification,
        verified: false,
        reason: "unknown_key",
      },
    },
  });
  await assert.rejects(
    client().signedTag("v3.0.0"),
    /does not call the signature of v3\.0\.0 verified \(unknown_key\)/,
  );
});

test("a commit off main is refused", async () => {
  for (const status of ["ahead", "diverged"]) {
    fake.answer(`/compare/${mainHead}...${commit}`, {
      status: 200,
      body: { status },
    });
    await assert.rejects(client().onMain("v3.0.0", commit), /is not on main/);
  }
  fake.answer(`/compare/${mainHead}...${commit}`, { status: 500, body: {} });
  await assert.rejects(
    client().onMain("v3.0.0", commit),
    /GitHub answered 500/,
  );
});

test("a tag named main refuses the release, since it could shadow the branch", async () => {
  fake.answer("/git/ref/tags/main", {
    status: 200,
    body: { ref: "refs/tags/main", object: { type: "commit", sha: commit } },
  });
  await assert.rejects(
    client().onMain("v3.0.0", commit),
    /A tag is named main/,
  );
});

test("a download that is not the signed tree is refused", async () => {
  const cases = [
    archiveOf(commit, {
      ...files,
      ".npmrc": "registry=http://evil.invalid/\n",
    }),
    archiveOf(commit, { ...files, "app/page.tsx": "export default 2\n" }),
    archiveOf(commit, { "package.json": files["package.json"] }),
  ];
  for (const [index, archive] of cases.entries()) {
    const variant = await fakeGitHub(repo, [{ ...release, archive }], "v3.0.0");
    await assert.rejects(
      gitHub({ api: variant.api, repo, key: key.publicKey }).download(
        commit,
        join(dir, String(index)),
        tree,
      ),
      /is not the tree its signed tag names/,
    );
    await variant.close();
  }
});

test("the download matches and the token never reaches the download server", async () => {
  const gh = gitHub({
    api: fake.api,
    repo,
    key: key.publicKey,
    token: "test-token-value",
  });
  await gh.download(
    commit,
    join(dir, "release"),
    (await gh.signedTag("v3.0.0")).tree,
  );
  assert.equal(
    readFileSync(join(dir, "release", "app", "page.tsx"), "utf8"),
    files["app/page.tsx"],
  );
  assert.ok(
    fake.seen.every(
      (request) => request.authorization === "Bearer test-token-value",
    ),
  );
  assert.equal(fake.downloadsSeen.length, 1);
  assert.equal(fake.downloadsSeen[0].authorization, undefined);
});

test("a tree's file list is taken only when it is that tree", async () => {
  assert.deepEqual(
    (await client().files(tree)).map((entry) => entry.path).toSorted(),
    ["app/page.tsx", "package.json"],
  );
  const listing = treeOf(files);
  fake.answer(`/git/trees/${tree}?recursive=1`, {
    status: 200,
    body: {
      sha: tree,
      truncated: false,
      tree: [
        ...listing,
        {
          path: "app/extra.txt",
          mode: "100644",
          type: "blob",
          sha: "e".repeat(40),
        },
      ],
    },
  });
  await assert.rejects(
    client().files(tree),
    new RegExp(`GitHub's list of tree ${tree.slice(0, 7)} is not that tree`),
  );
  fake.answer(`/git/trees/${tree}?recursive=1`, {
    status: 200,
    body: { sha: tree, truncated: true, tree: listing },
  });
  await assert.rejects(client().files(tree), /listed only part/);
});

test("an answer from GitHub larger than the limit is refused, with or without a length", async () => {
  fake.answer("/releases/latest", {
    status: 200,
    body: { tag_name: "v3.0.0", padding: "x".repeat(1024 * 1024) },
  });
  await assert.rejects(client().latest(), /larger than 1 MB/);
  // No content-length: the body is cut off as it streams in.
  const endless = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "application/json" });
    response.write('{"tag_name":"v3.0.0","padding":"');
    const chunk = "x".repeat(64 * 1024);
    const timer = setInterval(() => response.write(chunk), 1);
    response.on("close", () => clearInterval(timer));
  });
  await new Promise((done) =>
    endless.listen(0, "127.0.0.1", () => done(undefined)),
  );
  const address = endless.address();
  const api = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
  try {
    await assert.rejects(
      gitHub({ api, repo, key: key.publicKey }).latest(),
      /larger than 1 MB/,
    );
  } finally {
    endless.closeAllConnections();
    await new Promise((done) => endless.close(() => done(undefined)));
  }
});

test("GitHub down is an error, not a hang", async () => {
  await fake.close();
  await assert.rejects(
    gitHub({ api: "http://127.0.0.1:9", repo, key: releaseKey }).latest(),
  );
  fake = await fakeGitHub(repo, [], null);
  assert.equal(
    await gitHub({ api: fake.api, repo, key: releaseKey }).latest(),
    null,
  );
  assert.equal(existsSync(join(dir, "release")), false);
});
