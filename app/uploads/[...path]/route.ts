import { promises as fs } from "node:fs";
import path from "node:path";

// Next.js only serves the files that were in public/ when it was built, so
// pictures uploaded since then come through here. They are public.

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
  const { path: segments } = await params;
  if (!segments || segments.length === 0) {
    return new Response("not found", { status: 404 });
  }

  // Reject path traversal.
  if (segments.some((s) => s.includes("..") || s.startsWith("/"))) {
    return new Response("forbidden", { status: 403 });
  }

  const filePath = path.join(ROOT, ...segments);
  if (!filePath.startsWith(ROOT)) {
    return new Response("forbidden", { status: 403 });
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      return new Response("not found", { status: 404 });
    }
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] ?? "application/octet-stream";
    // A day, so a deleted picture does not live on in caches for long.
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "content-type": mime,
        "content-length": String(stat.size),
        "cache-control": "public, max-age=86400",
      },
    });
  } catch {
    return new Response("not found", { status: 404 });
  }
}

export const dynamic = "force-dynamic";
