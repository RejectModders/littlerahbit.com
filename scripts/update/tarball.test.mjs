import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, beforeEach, test } from "node:test";
import { gzipSync } from "node:zlib";
import { tarLimits, unpackTarball } from "./tarball.mjs";
import { tarEntry } from "./test-helpers.mjs";

/** @typedef {import("./test-helpers.mjs").Entry} Entry */

const top = "owner-site-0123abc";
/** @type {Entry[]} */
const start = [
  { name: `${top}/`, type: "5" },
  { name: `${top}/package.json`, content: "{}" },
];
const archive = (/** @type {Entry[]} */ entries) =>
  gzipSync(Buffer.concat([...entries.map(tarEntry), Buffer.alloc(1024)]));

let base = "";
let dest = "";
beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), "update-tarball-"));
  dest = join(base, "release");
  mkdirSync(dest);
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

const unpack = (/** @type {Buffer} */ bytes, limits = tarLimits) =>
  unpackTarball(Readable.from([bytes]), dest, limits);

/** Unpacks entries that must be refused, and checks nothing landed outside the release folder. @param {Entry[]} entries */
async function refused(entries) {
  const error = await unpack(archive(entries)).then(
    () => null,
    (/** @type {Error} */ problem) => problem,
  );
  assert.ok(
    error instanceof Error,
    JSON.stringify(entries.map((entry) => entry.name)),
  );
  assert.deepEqual(readdirSync(base), ["release"]);
  assert.equal(existsSync(join(base, "outside.txt")), false);
  return error.message;
}

test("unpacks plain files with the top folder dropped, and says which are executable", async () => {
  const executable = await unpack(
    archive([
      ...start,
      { name: `${top}/app/page.tsx`, content: "export default 1\n" },
      { name: `${top}/bin/run.sh`, content: "#!/bin/sh\n", mode: 0o775 },
    ]),
  );
  assert.equal(
    readFileSync(join(dest, "app", "page.tsx"), "utf8"),
    "export default 1\n",
  );
  assert.equal(existsSync(join(dest, top)), false);
  assert.deepEqual(Object.fromEntries(executable), {
    "package.json": false,
    "app/page.tsx": false,
    "bin/run.sh": true,
  });
});

test("a path with a way out, or an absolute one, is refused", async () => {
  for (const name of [
    `${top}/../../outside.txt`,
    `${top}/a/../../outside.txt`,
    "../outside.txt",
    "/etc/outside.txt",
    "C:/outside.txt",
    `${top}/a\\..\\..\\outside.txt`,
  ]) {
    assert.match(
      await refused([...start, { name, content: "x" }]),
      /not a plain path inside the release/,
    );
  }
});

test("names Windows would read as another file (short names, a trailing dot or space) are refused on every system", async () => {
  for (const name of [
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
    assert.match(
      await refused([...start, { name: `${top}/${name}`, content: "x" }]),
      /not a plain path inside the release/,
    );
  }
  // A tilde with no digit after it is an ordinary name.
  await unpack(
    archive([...start, { name: `${top}/notes~draft.txt`, content: "x" }]),
  );
  assert.equal(readFileSync(join(dest, "notes~draft.txt"), "utf8"), "x");
});

test("links, devices and pipes are refused", async () => {
  assert.match(
    await refused([
      ...start,
      { name: `${top}/node_modules`, type: "2", linkname: "/home/container" },
    ]),
    /a symbolic link/,
  );
  assert.match(
    await refused([
      ...start,
      { name: `${top}/lock`, type: "1", linkname: "../../outside.txt" },
    ]),
    /a hard link/,
  );
  assert.match(
    await refused([...start, { name: `${top}/disk`, type: "4" }]),
    /a device/,
  );
  assert.match(
    await refused([...start, { name: `${top}/pipe`, type: "6" }]),
    /a named pipe/,
  );
});

test("anything over the limits is refused", async () => {
  assert.deepEqual(
    [tarLimits.downloadBytes, tarLimits.unpackedBytes, tarLimits.entries],
    [30 * 1024 * 1024, 150 * 1024 * 1024, 3000],
  );
  const folder = { name: `${top}/`, type: "5" };
  await assert.rejects(
    unpack(archive([folder, { name: `${top}/big`, content: "x".repeat(11) }]), {
      ...tarLimits,
      fileBytes: 10,
    }),
    /which is larger than/,
  );
  await assert.rejects(
    unpack(
      archive([
        folder,
        { name: `${top}/a`, content: "1234567890" },
        { name: `${top}/b`, content: "123456" },
      ]),
      { ...tarLimits, unpackedBytes: 15 },
    ),
    /unpacks to more than/,
  );
  await assert.rejects(
    unpack(
      archive([
        folder,
        ...["a", "b", "c", "d"].map((name) => ({ name: `${top}/${name}` })),
      ]),
      { ...tarLimits, entries: 4 },
    ),
    /more than 4 files/,
  );
  const noise = gzipSync(
    Buffer.from(
      Array.from({ length: 50_000 }, (_, index) => (index * 7919) % 251),
    ),
    { level: 0 },
  );
  await assert.rejects(
    unpack(noise, { ...tarLimits, downloadBytes: 10_000 }),
    /The download is larger than/,
  );
});

test("a damaged archive or something else entirely is refused", async () => {
  await assert.rejects(
    unpack(Buffer.from("<html>Not Found</html>")),
    /incorrect header check/,
  );
  const good = archive(start);
  await assert.rejects(
    unpack(good.subarray(0, good.length - 20)),
    /unexpected end of file|ended before its archive did/,
  );
  assert.match(
    await refused([{ name: "package.json", content: "{}" }]),
    /a file in place of the release's top folder/,
  );
  assert.match(
    await refused([...start, { name: "another-top/x.js", content: "x" }]),
    /outside the release's one top folder/,
  );
});
