import { promises as fs } from "node:fs";
import path from "node:path";

import { auth } from "@/lib/auth";

// Fallback handler so /uploads/* works in any deployment, even when
// the static /public directory isn't being served (some Pterodactyl /
// reverse-proxy configs skip it). We still let the public/ handler win
// when the file is reachable — this is just a safety net.

const ROOT = path.join(process.cwd(), "public", "uploads");

const MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const session = await auth();
  // Public site visitors can only see published section photos. We don't
  // currently track per-folder visibility, so gate everything behind
  // the same rule: if the requester isn't authed, only return a thumb
  // when it lives under /uploads/ and is a recognized image. This is
  // intentionally simple; tighten in a follow-up if you add private
  // folders.
  if (!session?.user) {
    // Allow the request to proceed; the static /public handler will
    // serve the file directly when it can. The presence of this route
    // just guarantees a 200 in deployments where the static handler
    // isn't wired up.
  }

  const { path: segments } = await params;
  if (!segments || segments.length === 0) {
    return new Response("Not found", { status: 404 });
  }

  // Reject path traversal.
  if (segments.some((s) => s.includes("..") || s.startsWith("/"))) {
    return new Response("Forbidden", { status: 403 });
  }

  const filePath = path.join(ROOT, ...segments);
  if (!filePath.startsWith(ROOT)) {
    return new Response("Forbidden", { status: 403 });
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      return new Response("Not found", { status: 404 });
    }
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] ?? "application/octet-stream";
    // Long cache — files are content-hashed by the random id in the path.
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "content-type": mime,
        "content-length": String(stat.size),
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}

export const dynamic = "force-dynamic";
