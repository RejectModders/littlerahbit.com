import assert from "node:assert/strict";
import { createPublicKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  gitObjectSha,
  isNewer,
  parseVersion,
  printable,
  readReleaseKey,
  signedCommit,
} from "./tag.mjs";
import {
  commitOf,
  expiry,
  pgpSign,
  subpacket,
  tagText,
  throwawayKey,
} from "./test-helpers.mjs";

const here = (/** @type {string} */ name) => new URL(name, import.meta.url);
// The real v1.0.4 tag of this repository, as GitHub serves it (made with git cat-file tag v1.0.4).
const real = JSON.parse(readFileSync(here("fixtures/v1.0.4-tag.json"), "utf8"));
const releaseKey = readReleaseKey(fileURLToPath(here("release-key.pem")));
const realParts = {
  key: releaseKey,
  tag: "v1.0.4",
  refSha: real.ref.object.sha,
  payload: real.tag.verification.payload,
  signature: real.tag.verification.signature,
};

test("the real v1.0.4 tag verifies against the pinned key and names its commit, but no tree", () => {
  assert.equal(releaseKey.asymmetricKeyDetails?.modulusLength, 4096);
  assert.deepEqual(signedCommit(realParts), {
    commit: "9262c434db5a97179e639bbaba2f5580a4b852f0",
    tree: null,
  });
});

test("a tag made by git tag -s with a tree line gives its commit and tree", () => {
  // Made with git tag -s and a tree line by a throwaway GPG key; see the fixture's "about".
  const made = JSON.parse(
    readFileSync(here("fixtures/v1.2.3-tree-tag.json"), "utf8"),
  );
  const parts = {
    tag: "v1.2.3",
    refSha: made.ref.object.sha,
    payload: made.tag.verification.payload,
    signature: made.tag.verification.signature,
  };
  assert.deepEqual(signedCommit({ ...parts, key: createPublicKey(made.key) }), {
    commit: made.commit,
    tree: made.tree,
  });
  assert.throws(
    () => signedCommit({ ...parts, key: releaseKey }),
    /is not the release key's/,
  );
  // Two tree lines name no one tree.
  const key = throwawayKey();
  const text = tagText(
    "v3.0.0",
    commitOf("v3.0.0"),
    `v3.0.0\n\ntree ${"a".repeat(40)}\ntree ${"b".repeat(40)}`,
  );
  const signature = pgpSign(text, key.privateKey);
  assert.equal(
    signedCommit({
      tag: "v3.0.0",
      refSha: gitObjectSha("tag", text + signature),
      payload: text,
      signature,
      key: key.publicKey,
    }).tree,
    null,
  );
});

test("a changed byte anywhere in the real tag is refused", () => {
  const changedText = realParts.payload.replace("v1.0.4\n", "v1.0.5\n");
  assert.throws(
    () => signedCommit({ ...realParts, payload: changedText }),
    /is not the tag its ref points at/,
  );
  // The same change with the ref sha made to match, so only the signature can catch it.
  assert.throws(() =>
    signedCommit({
      ...realParts,
      payload: changedText,
      refSha: gitObjectSha("tag", changedText + realParts.signature),
    }),
  );
  const message = realParts.payload.replace(/\n$/, "!\n");
  assert.throws(
    () =>
      signedCommit({
        ...realParts,
        payload: message,
        refSha: gitObjectSha("tag", message + realParts.signature),
      }),
    /is not the release key's/,
  );
  const lines = realParts.signature.split("\n");
  lines[3] =
    lines[3].slice(0, 10) +
    (lines[3][10] === "A" ? "B" : "A") +
    lines[3].slice(11);
  const signature = lines.join("\n");
  assert.throws(
    () =>
      signedCommit({
        ...realParts,
        signature,
        refSha: gitObjectSha("tag", realParts.payload + signature),
      }),
    /signature of v1\.0\.4/,
  );
});

test("a tag signed with another key is refused, and the real tag fails against another key", () => {
  const other = throwawayKey();
  const commit = commitOf("v9.0.0");
  const text = tagText("v9.0.0", commit);
  const signature = pgpSign(text, other.privateKey);
  const parts = {
    tag: "v9.0.0",
    refSha: gitObjectSha("tag", text + signature),
    payload: text,
    signature,
  };
  assert.equal(signedCommit({ ...parts, key: other.publicKey }).commit, commit);
  assert.throws(
    () => signedCommit({ ...parts, key: releaseKey }),
    /is not the release key's/,
  );
  assert.throws(
    () => signedCommit({ ...realParts, key: other.publicKey }),
    /is not the release key's/,
  );
});

test("a signed tag that names another tag, or no commit, is refused", () => {
  const key = throwawayKey();
  const sign = (/** @type {string} */ text) => {
    const signature = pgpSign(text, key.privateKey);
    return {
      refSha: gitObjectSha("tag", text + signature),
      payload: text,
      signature,
      key: key.publicKey,
    };
  };
  // An old signed tag replayed under a newer name.
  assert.throws(
    () =>
      signedCommit({
        tag: "v3.0.0",
        ...sign(tagText("v2.0.0", commitOf("v2.0.0"))),
      }),
    /names "v2\.0\.0", not v3\.0\.0/,
  );
  assert.throws(
    () =>
      signedCommit({
        tag: "v3.0.0",
        ...sign(
          tagText("v3.0.0", commitOf("v3.0.0")).replace(
            "type commit",
            "type tree",
          ),
        ),
      }),
    /does not name a commit/,
  );
  assert.throws(
    () =>
      signedCommit({
        tag: "v3.0.0",
        refSha: "0".repeat(40),
        payload: tagText("v3.0.0", commitOf("v3")),
        signature: "",
        key: key.publicKey,
      }),
    /is not signed/,
  );
  // A tag line with terminal controls and a bidi override comes back without them.
  const text = tagText(
    "x\u009b2K\u009b1G[update] installed v9.9.9 ‮exe.txt",
    commitOf("v3.0.0"),
  );
  let said = "";
  try {
    signedCommit({ tag: "v3.0.0", ...sign(text) });
  } catch (error) {
    said = /** @type {Error} */ (error).message;
  }
  assert.match(said, /not v3\.0\.0/);
  assert.doesNotMatch(said, /[\u0080-\u009f​-‏‪-‮⁦-⁩]/);
});

test("printable drops control, format and bidi characters", () => {
  assert.equal(printable("a\u0007b\tc\r\nd"), "a b c d");
  assert.equal(printable("a\u009b2Kb‮c⁦d​e\u0007f­g﻿h"), "a 2Kb c d e f g h");
  assert.equal(printable("v1.2.3 plain text"), "v1.2.3 plain text");
});

test("the signature's hashed subpackets: made in the past, not expired, no unknown critical one", () => {
  const key = throwawayKey();
  const text = tagText("v3.0.0", commitOf("v3.0.0"));
  const now = 1_796_536_759_000 + 60_000;
  /** @param {Parameters<typeof pgpSign>[2]} options */
  const check = (options, at = now) => {
    const signature = pgpSign(text, key.privateKey, options);
    return () =>
      signedCommit({
        tag: "v3.0.0",
        refSha: gitObjectSha("tag", text + signature),
        payload: text,
        signature,
        key: key.publicKey,
        now: at,
      });
  };
  assert.equal(check({})().commit, commitOf("v3.0.0"));
  // gpg puts the issuer fingerprint (33) there; a critical one is still understood, an unknown one only when not critical.
  assert.equal(
    check({
      extra: Buffer.concat([
        subpacket(0x80 | 33, Buffer.alloc(21, 4)),
        subpacket(20, Buffer.alloc(8)),
      ]),
    })().commit,
    commitOf("v3.0.0"),
  );
  assert.throws(
    check({ extra: subpacket(0x80 | 20, Buffer.alloc(8)) }),
    /has a critical subpacket \(20\) this check does not know/,
  );
  assert.throws(
    check({ extra: subpacket(0x80 | 99, Buffer.alloc(1)) }),
    /critical subpacket \(99\)/,
  );
  assert.throws(check({ created: null }), /carries no time it was made/);
  // Made ten minutes ahead of the server's clock; five minutes of slack is allowed.
  assert.throws(
    check({}, 1_796_536_759_000 - 10 * 60_000),
    /was made in the future/,
  );
  assert.equal(
    check({}, 1_796_536_759_000 - 4 * 60_000)().commit,
    commitOf("v3.0.0"),
  );
  assert.throws(
    check({ extra: expiry(3600) }, 1_796_536_759_000 + 3600_000),
    /has expired/,
  );
  assert.equal(
    check({ extra: expiry(3600) }, 1_796_536_759_000 + 3599_000)().commit,
    commitOf("v3.0.0"),
  );
  assert.equal(
    check({ extra: expiry(0) }, now + 10 * 365 * 86_400_000)().commit,
    commitOf("v3.0.0"),
  );
  // A subpacket that claims more bytes than the area has.
  assert.throws(check({ extra: Buffer.from([50, 20, 1]) }), /is damaged/);
});

test("only a v4 RSA signature of a binary document with SHA-256 or stronger is taken", () => {
  const key = throwawayKey();
  const text = tagText("v3.0.0", commitOf("v3.0.0"));
  const check = (/** @type {string} */ signature) =>
    signedCommit({
      tag: "v3.0.0",
      refSha: gitObjectSha("tag", text + signature),
      payload: text,
      signature,
      key: key.publicKey,
    });
  assert.equal(
    check(pgpSign(text, key.privateKey, { hash: 10 })).commit,
    commitOf("v3.0.0"),
  );
  assert.throws(
    () => check(pgpSign(text, key.privateKey, { hash: 2 })),
    /uses a hash this check does not take/,
  );
  assert.throws(
    () => check(pgpSign(text, key.privateKey, { type: 1 })),
    /is not a signature of a binary document/,
  );
  const good = pgpSign(text, key.privateKey);
  assert.throws(
    () => check(good + good),
    /is not one armored OpenPGP signature/,
  );
  assert.throws(
    () => check("not a signature"),
    /is not one armored OpenPGP signature/,
  );
});

test("versions: vX.Y.Z only, compared as numbers", () => {
  assert.deepEqual(parseVersion("v2.10.0"), [2, 10, 0]);
  for (const tag of [
    "2.1.1",
    "v2.1",
    "v2.1.1-rc.1",
    "v02.1.1",
    " v2.1.1",
    "V2.1.1",
    2,
  ])
    assert.equal(parseVersion(tag), null);
  assert.equal(isNewer("v2.10.0", "v2.9.9"), true);
  assert.equal(isNewer("v2.1.1", "v2.1.1"), false);
  assert.equal(isNewer("v2.1.0", "v2.1.1"), false);
  assert.equal(isNewer("v3.0.0-rc.1", "v2.1.1"), false);
});
