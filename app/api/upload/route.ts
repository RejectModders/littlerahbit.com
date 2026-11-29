import { fileTypeFromBuffer } from "file-type";

import { auth } from "@/lib/auth";
import { saveMedia } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 15 * 1024 * 1024);

// Naive per-IP rate limit (sliding window in memory).
const RECENT: Map<string, number[]> = new Map();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 10;

function rateOk(ip: string): boolean {
  const now = Date.now();
  const arr = (RECENT.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_MAX) {
    RECENT.set(ip, arr);
    return false;
  }
  arr.push(now);
  RECENT.set(ip, arr);
  return true;
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateOk(ip)) {
    return new Response("Too many uploads. Try again in a minute.", {
      status: 429,
    });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return Response.json({ error: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "No file provided." }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return Response.json(
      { error: "Only images are allowed." },
      { status: 400 },
    );
  }
  if (file.size > MAX_BYTES) {
    return Response.json(
      {
        error: `File too large. Max ${Math.round(
          MAX_BYTES / 1024 / 1024,
        )} MB.`,
      },
      { status: 413 },
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Verify magic bytes (don't trust the client-supplied mime).
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !detected.mime.startsWith("image/")) {
    return Response.json(
      { error: "File is not a valid image." },
      { status: 400 },
    );
  }

  const altText = (formData.get("altText") as string | null) ?? null;
  const caption = (formData.get("caption") as string | null) ?? null;
  const rawFolder = (formData.get("folder") as string | null) ?? "";
  // Normalize: trim, lowercase, replace spaces with dashes, drop unsafe chars.
  const folder = rawFolder
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 48) || null;

  try {
    const result = await saveMedia({
      buffer,
      mime: detected.mime,
      originalName: file.name,
      altText,
      caption,
      folder: folder || null,
      uploadedById: session.user.id,
    });
    return Response.json({ ok: true, media: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to save image";
    return Response.json({ error: msg }, { status: 500 });
  }
}
