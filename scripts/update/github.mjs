// The updater's side of GitHub's public API: the latest release, its signed
// tag, whether its commit is on main, the commit's files and its tarball.
//
// The files of a release are trusted only through the signed tag: its text
// names the git tree of the commit, and the git tree of the unpacked tarball,
// worked out here from the bytes and modes, must be that one. So an archive
// changed on the way, or with a file added (an .npmrc pointing npm elsewhere,
// say) or left out, is refused, whatever GitHub's API says. The token, when
// there is one, goes only to the API address; fetch drops it when GitHub sends
// the download on elsewhere. Answers from the API are read up to a size limit.
import {
  closeSync,
  constants,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  readlinkSync,
} from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";
import { gitObjectSha, printable, signedCommit, treeId } from "./tag.mjs";
import { tarLimits, unpackTarball } from "./tarball.mjs";

const sha40 = /^[0-9a-f]{40}$/;
const megabyte = 1024 * 1024;

/** Where releases come from. */
export const releaseSource = {
  api: "https://api.github.com",
  repo: "RejectModders/littlerahbit.com",
};

/**
 * Every file and link under dir, as paths relative to it with forward
 * slashes. A link is listed as itself and never followed.
 * @param {string} dir
 * @param {string} [prefix]
 * @returns {string[]}
 */
export function filesIn(dir, prefix = "") {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      return entry.isDirectory() ? filesIn(dir, path) : [path];
    },
  );
}

/** A file's bytes, or for a link where it points, read without following a link. @param {string} path */
function contentOf(path) {
  let fd = 0;
  try {
    fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === "ELOOP")
      return Buffer.from(readlinkSync(path));
    throw error;
  }
  try {
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

/** @typedef {{ path: string, type: string, sha: string, mode: string }} TreeEntry */

/**
 * The git tree id of the files in dir, with executable those executable says.
 * @param {string} dir
 * @param {Map<string, boolean>} executable
 */
export function treeOfFolder(dir, executable) {
  return treeId(
    filesIn(dir).map((path) => ({
      path,
      mode: executable.get(path) ? "100755" : "100644",
      sha: gitObjectSha("blob", contentOf(join(dir, ...path.split("/")))),
    })),
  );
}

/** Text from GitHub for the log: one line, no control, format or bidi characters, not too long. @param {unknown} value */
const plain = (value) => printable(value).slice(0, 100);

/**
 * The JSON of an answer, read up to max bytes, so a huge or endless answer
 * cannot use up the memory.
 * @param {Response} response
 * @param {number} max
 */
async function readJson(response, max) {
  if (Number(response.headers.get("content-length")) > max) {
    await response.body?.cancel();
    throw new Error(`GitHub's answer is larger than ${max / megabyte} MB.`);
  }
  /** @type {Buffer[]} */
  const chunks = [];
  let size = 0;
  for await (const chunk of /** @type {AsyncIterable<Uint8Array>} */ (
    response.body ?? []
  )) {
    size += chunk.length;
    if (size > max)
      throw new Error(`GitHub's answer is larger than ${max / megabyte} MB.`);
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

/**
 * @param {{ api: string, repo: string, key: import("node:crypto").KeyObject, token?: string, signal?: AbortSignal, limits?: import("./tarball.mjs").TarLimits }} options
 *   key is the release key that tags must be signed with
 */
export function gitHub({ api, repo, token, signal, key, limits = tarLimits }) {
  /** @type {Record<string, string>} */
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "littlerahbit-updater",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  /** @param {string} path @param {number} [ms] */
  const get = (path, ms = 30_000) => {
    const timeout = AbortSignal.timeout(ms);
    return fetch(`${api}/repos/${repo}${path}`, {
      headers,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  };

  /** @param {string} path @param {number} [ms] @param {number} [max] */
  async function json(path, ms, max = megabyte) {
    const response = await get(path, ms);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(
        `GitHub answered ${response.status} for ${path.split("?")[0]}.`,
      );
    }
    return readJson(response, max);
  }

  /** The latest release's tag, or null when there is none. */
  async function latest() {
    const response = await get("/releases/latest");
    if (response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(
        `GitHub answered ${response.status} for the latest release.`,
      );
    }
    return plain((await readJson(response, megabyte))?.tag_name);
  }

  /**
   * The commit and tree of tag, once its tag is proven: asked for by its exact
   * ref, refs/tags/<tag>, so no branch of the same name can answer; an
   * annotated tag, not a lightweight one; GitHub calls it verified; the
   * signature holds against the pinned key here; and the signed text names the
   * commit's tree.
   * @param {string} tag
   * @returns {Promise<{ commit: string, tree: string }>}
   */
  async function signedTag(tag) {
    const ref = await json(`/git/ref/tags/${encodeURIComponent(tag)}`);
    if (ref?.ref !== `refs/tags/${tag}`)
      throw new Error(`GitHub gave another ref for ${tag}.`);
    if (ref?.object?.type !== "tag")
      throw new Error(
        `The tag ${tag} is not an annotated tag, so it carries no signature.`,
      );
    const refSha = String(ref.object.sha ?? "");
    if (!sha40.test(refSha))
      throw new Error(`GitHub gave no tag object for ${tag}.`);
    const object = await json(`/git/tags/${refSha}`);
    if (object?.sha !== refSha)
      throw new Error(`GitHub gave another tag object for ${tag}.`);
    if (object?.verification?.verified !== true)
      throw new Error(
        `GitHub does not call the signature of ${tag} verified (${plain(object?.verification?.reason)}).`,
      );
    const { commit, tree } = signedCommit({
      tag,
      refSha,
      payload: object.verification.payload,
      signature: object.verification.signature,
      key,
    });
    if (!tree)
      throw new Error(
        `The signed text of ${tag} names no tree (one line "tree <id>"), so its files cannot be checked.`,
      );
    return { commit, tree };
  }

  /**
   * Throws unless commit is main's head or one before it. Main's head is read
   * by its full ref and compared by sha, because a short name in a compare
   * could be taken for a tag called main; such a tag refuses the release.
   * @param {string} tag
   * @param {string} commit
   */
  async function onMain(tag, commit) {
    const shadow = await get("/git/ref/tags/main");
    await shadow.body?.cancel();
    if (shadow.status === 200)
      throw new Error(
        `A tag is named main, like the branch, so ${tag} cannot be checked against main.`,
      );
    if (shadow.status !== 404)
      throw new Error(
        `GitHub answered ${shadow.status} when asked for a tag named main.`,
      );
    const head = await json("/git/ref/heads/main");
    const headSha =
      head?.ref === "refs/heads/main" && head?.object?.type === "commit"
        ? String(head.object.sha ?? "")
        : "";
    if (!sha40.test(headSha))
      throw new Error("GitHub gave no commit for the main branch.");
    const compared = await json(`/compare/${headSha}...${commit}`);
    if (compared?.status !== "behind" && compared?.status !== "identical")
      throw new Error(`The commit of ${tag} is not on main.`);
  }

  /**
   * GitHub's list of the files in a signed tree, once the tree id built from
   * the list is that one.
   * @param {string} tree
   * @returns {Promise<TreeEntry[]>}
   */
  async function files(tree) {
    const listing = await json(
      `/git/trees/${tree}?recursive=1`,
      60_000,
      20 * megabyte,
    );
    // A tree too big for one answer comes back cut short, and then not every file could be checked.
    if (listing?.truncated !== false || !Array.isArray(listing.tree))
      throw new Error(`GitHub listed only part of tree ${tree.slice(0, 7)}.`);
    /** @type {TreeEntry[]} */
    const entries = listing.tree.filter(
      (/** @type {TreeEntry} */ entry) => entry?.type !== "tree",
    );
    const good = entries.every(
      (entry) =>
        typeof entry?.path === "string" &&
        /^(100644|100755|120000|160000)$/.test(entry.mode) &&
        sha40.test(entry.sha),
    );
    if (!good || treeId(entries) !== tree)
      throw new Error(
        `GitHub's list of tree ${tree.slice(0, 7)} is not that tree.`,
      );
    return entries;
  }

  /**
   * The commit's files into dest, an empty folder: the tarball unpacked here,
   * then its git tree worked out and checked against the signed one.
   * @param {string} commit
   * @param {string} dest
   * @param {string} tree the tree id the signed tag names
   */
  async function download(commit, dest, tree) {
    const response = await get(`/tarball/${commit}`, 300_000);
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error(`GitHub answered ${response.status} for the download.`);
    }
    if (Number(response.headers.get("content-length")) > limits.downloadBytes) {
      await response.body.cancel();
      throw new Error(
        `The download is larger than ${limits.downloadBytes / 1024 / 1024} MB.`,
      );
    }
    mkdirSync(dest, { recursive: true });
    const executable = await unpackTarball(
      Readable.fromWeb(
        /** @type {import("node:stream/web").ReadableStream} */ (response.body),
      ),
      dest,
      limits,
    );
    if (treeOfFolder(dest, executable) !== tree)
      throw new Error(
        `The download of commit ${commit.slice(0, 7)} is not the tree its signed tag names, so nothing was installed.`,
      );
  }

  return { latest, signedTag, onMain, files, download };
}
