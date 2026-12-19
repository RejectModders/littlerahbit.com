// What counts as a release, and the check of its signed tag.
//
// A release is a tag vMAJOR.MINOR.PATCH, newer than the version running. Its
// tag must be an annotated tag signed with the owner's key, and the signature
// is checked here with node:crypto against the public key in release-key.pem.
// GitHub's own "verified" is asked as well, but it trusts any key the account
// holds, and a stolen account can add one. A new key can only arrive in a
// release signed by the old one, because the key that checks is the one
// already installed. A key or signature the owner revokes is only noticed
// through GitHub's "verified", which a stolen account can still give.
//
// The signed text must also carry a line "tree <id>": the git tree of the
// commit. The updater works out the tree of the files it downloaded itself and
// needs the same id, so the files are bound to the signature and not only to
// what GitHub's API says about the commit.
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";

/** The release key, scripts/update/release-key.pem, ready to check with. @param {string} path */
export const readReleaseKey = (path) => createPublicKey(readFileSync(path));

// A lowercase v and three numbers without leading zeros: no 1.4.0, v1.4 or v1.4.0-rc.1.
const tagPattern = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/** @param {unknown} tag @returns {number[] | null} */
export function parseVersion(tag) {
  const match = typeof tag === "string" ? tagPattern.exec(tag) : null;
  return match ? match.slice(1, 4).map(Number) : null;
}

/** True when tag a names a newer version than tag b, compared as numbers. @param {unknown} a @param {unknown} b */
export function isNewer(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/** Git's id for an object: SHA-1 over "<type> <size>\0" and its bytes. @param {string} type @param {string | Buffer} content */
export function gitObjectSha(type, content) {
  const bytes = Buffer.from(content);
  return createHash("sha1")
    .update(`${type} ${bytes.length}\0`)
    .update(bytes)
    .digest("hex");
}

/**
 * Git's id for the tree that holds entries (files, by path with forward
 * slashes, their mode as git writes it and their blob id), with the folders
 * built from the paths, as git builds them.
 * @param {{ path: string, mode: string, sha: string }[]} entries
 */
export function treeId(entries) {
  /** @typedef {Map<string, Folder | { mode: string, sha: string }>} Folder */
  /** @type {Folder} */
  const top = new Map();
  for (const { path, mode, sha } of entries) {
    const parts = path.split("/");
    let folder = top;
    for (const part of parts.slice(0, -1)) {
      let next = folder.get(part);
      if (!(next instanceof Map)) folder.set(part, (next = new Map()));
      folder = next;
    }
    folder.set(/** @type {string} */ (parts.at(-1)), { mode, sha });
  }
  /** @param {Folder} folder @returns {string} */
  const id = (folder) => {
    const items = [...folder].map(([name, item]) =>
      item instanceof Map
        ? { name, mode: "40000", sha: id(item), order: `${name}/` }
        : { name, mode: item.mode, sha: item.sha, order: name },
    );
    // Git sorts by name as bytes, a folder as if its name ended in a slash.
    items.sort((a, b) =>
      Buffer.compare(Buffer.from(a.order), Buffer.from(b.order)),
    );
    return gitObjectSha(
      "tree",
      Buffer.concat(
        items.flatMap((item) => [
          Buffer.from(`${item.mode} ${item.name}\0`),
          Buffer.from(item.sha, "hex"),
        ]),
      ),
    );
  };
  return id(top);
}

/** Text from outside for a log line or the state file: no control, format or bidi characters. @param {unknown} text */
export const printable = (text) =>
  String(text ?? "").replaceAll(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ");

// A signature made more than this far ahead of the server's clock is refused.
const clockSlack = 5 * 60_000;

/**
 * The creation and expiry times in a signature's hashed subpackets (RFC 4880,
 * 5.2.3.1). A critical subpacket this check does not know refuses the signature,
 * as the RFC asks.
 * @param {Buffer} area
 */
function signedTimes(area) {
  let created = 0;
  let expires = 0;
  for (let at = 0; at < area.length;) {
    const first = area[at];
    let start = at + 1;
    let length = first;
    if (first >= 255) [start, length] = [at + 5, area.readUInt32BE(at + 1)];
    else if (first >= 192)
      [start, length] = [at + 2, ((first - 192) << 8) + area[at + 1] + 192];
    if (length < 1 || start + length > area.length)
      throw new Error("is damaged");
    const type = area[start] & 0x7f;
    const body = area.subarray(start + 1, start + length);
    if (type === 2 && body.length === 4) created = body.readUInt32BE(0);
    else if (type === 3 && body.length === 4) expires = body.readUInt32BE(0);
    // 16 and 33 name the key; the RSA check below is what decides.
    else if (area[start] & 0x80 && type !== 16 && type !== 33)
      throw new Error(
        `has a critical subpacket (${type}) this check does not know`,
      );
    at = start + length;
  }
  return { created, expires };
}

// OpenPGP hash algorithm numbers. SHA-1 and older are not taken.
/** @type {Record<number, string>} */
const hashes = { 8: "sha256", 9: "sha384", 10: "sha512" };

const armor =
  /^-----BEGIN PGP SIGNATURE-----\n(?:[A-Za-z]+: [^\n]*\n)*\n([A-Za-z0-9+/=\n]+?)\n(?:=[A-Za-z0-9+/]{4}\n)?-----END PGP SIGNATURE-----\n$/;

/**
 * The body of the one signature packet in an armored signature. Anything
 * else, or anything more, is refused.
 * @param {string} armored
 */
function signaturePacket(armored) {
  const match = armor.exec(armored);
  if (!match) throw new Error("is not one armored OpenPGP signature");
  const bytes = Buffer.from(match[1].replaceAll("\n", ""), "base64");
  const first = bytes[0];
  let tag = 0;
  let start = 0;
  let length = 0;
  if ((first & 0xc0) === 0xc0) {
    tag = first & 0x3f;
    const octet = bytes[1];
    if (octet < 192) [start, length] = [2, octet];
    else if (octet < 224)
      [start, length] = [3, ((octet - 192) << 8) + bytes[2] + 192];
    else if (octet === 255) [start, length] = [6, bytes.readUInt32BE(2)];
    else throw new Error("uses a packet length this check does not read");
  } else if (first & 0x80) {
    tag = (first >> 2) & 0x0f;
    const size = 1 << (first & 3);
    if (size > 4)
      throw new Error("uses a packet length this check does not read");
    [start, length] = [1 + size, bytes.readUIntBE(1, size)];
  }
  if (tag !== 2 || start + length !== bytes.length)
    throw new Error("is not exactly one signature packet");
  return bytes.subarray(start);
}

/**
 * Whether signature, armored as git stores it in a tag, is key's signature of
 * text: an OpenPGP version 4 RSA signature of a binary document (RFC 4880,
 * section 5.2.4), which is what `git tag -s` makes with an RSA key. It must
 * have been made before now (give or take five minutes) and not have expired.
 * @param {string} text
 * @param {string} signature
 * @param {import("node:crypto").KeyObject} key
 * @param {number} [now]
 */
export function signatureHolds(text, signature, key, now = Date.now()) {
  const packet = signaturePacket(signature);
  if (packet[0] !== 4) throw new Error("is not a version 4 signature");
  if (packet[1] !== 0x00)
    throw new Error("is not a signature of a binary document");
  if (packet[2] !== 1) throw new Error("is not an RSA signature");
  const hash = hashes[packet[3]];
  if (!hash) throw new Error("uses a hash this check does not take");
  if (key.asymmetricKeyType !== "rsa")
    throw new Error("cannot be checked with this key");
  const hashedEnd = 6 + packet.readUInt16BE(4);
  const { created, expires } = signedTimes(packet.subarray(6, hashedEnd));
  if (!created) throw new Error("carries no time it was made");
  if (created * 1000 > now + clockSlack)
    throw new Error("was made in the future");
  if (expires && (created + expires) * 1000 <= now)
    throw new Error("has expired");
  let at = hashedEnd + 2 + packet.readUInt16BE(hashedEnd);
  const quick = packet.subarray(at, at + 2);
  at += 2;
  const bits = packet.readUInt16BE(at);
  const value = packet.subarray(at + 2);
  if (quick.length !== 2 || value.length !== Math.ceil(bits / 8))
    throw new Error("is damaged");

  const trailer = Buffer.alloc(6);
  trailer[0] = 4;
  trailer[1] = 0xff;
  trailer.writeUInt32BE(hashedEnd, 2);
  const signed = Buffer.concat([
    Buffer.from(text),
    packet.subarray(0, hashedEnd),
    trailer,
  ]);
  if (!createHash(hash).update(signed).digest().subarray(0, 2).equals(quick))
    return false;
  // OpenPGP drops leading zero bytes from the number; RSA wants the full width.
  const width = (key.asymmetricKeyDetails?.modulusLength ?? 0) / 8;
  if (value.length > width) return false;
  return verify(
    hash,
    signed,
    key,
    Buffer.concat([Buffer.alloc(width - value.length), value]),
  );
}

/**
 * The commit a signed tag names, and the tree its text names (null when it
 * names none, or more than one), once everything holds: the tag object made
 * from text and signature is the one refSha names, the signed text names this
 * tag and a commit, and key signed it. Throws with the reason otherwise.
 * @param {{ tag: string, refSha: string, payload: string, signature: string, key: import("node:crypto").KeyObject, now?: number }} parts
 * @returns {{ commit: string, tree: string | null }}
 */
export function signedCommit({ tag, refSha, payload, signature, key, now }) {
  if (
    typeof payload !== "string" ||
    typeof signature !== "string" ||
    !signature
  )
    throw new Error(`The tag ${tag} is not signed.`);
  if (gitObjectSha("tag", payload + signature) !== refSha)
    throw new Error(
      `The signed text GitHub gave for ${tag} is not the tag its ref points at.`,
    );
  const fields =
    /^object ([0-9a-f]{40})\ntype commit\ntag ([^\n]+)\ntagger [^\n]+\n\n/.exec(
      payload,
    );
  if (!fields) throw new Error(`The tag ${tag} does not name a commit.`);
  if (fields[2] !== tag)
    throw new Error(
      `The signed tag names ${JSON.stringify(printable(fields[2]).slice(0, 40))}, not ${tag}.`,
    );
  let holds = false;
  try {
    holds = signatureHolds(payload, signature, key, now);
  } catch (error) {
    throw new Error(
      `The signature of ${tag} ${error instanceof Error ? error.message : "cannot be read"}.`,
    );
  }
  if (!holds)
    throw new Error(`The signature of ${tag} is not the release key's.`);
  const trees = [
    ...payload.slice(fields[0].length).matchAll(/^tree ([0-9a-f]{40})$/gm),
  ];
  return { commit: fields[1], tree: trees.length === 1 ? trees[0][1] : null };
}
