import { db } from "@/lib/db/client";
import { uploadLimit } from "@/lib/photo-types";
import { addPhoto } from "@/lib/photos";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getAdmin } from "@/lib/session";
import { photoStore } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = uploadLimit(process.env.MAX_UPLOAD_BYTES);
// Room for the words sent along with the picture.
const MAX_BODY_BYTES = MAX_BYTES + 64 * 1024;

// Room for a large pick from the camera roll, which uploads one at a time.
const allowUpload = createRateLimiter(100, 60_000);

const refuse = (error: string, status = 400) =>
  Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await getAdmin();
  if (!user) {
    return new Response("unauthorized", { status: 401 });
  }
  if (!allowUpload(clientIp(req.headers))) {
    return new Response("too many uploads. try again in a minute.", {
      status: 429,
    });
  }

  const tooLarge = () =>
    refuse(
      `file too large. max ${Math.round(MAX_BYTES / 1024 / 1024)} mb.`,
      413,
    );
  // Refused before the body is read into memory.
  if (Number(req.headers.get("content-length")) > MAX_BODY_BYTES) {
    return tooLarge();
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return refuse("invalid form data.");
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return refuse("no file provided.");
  }
  if (file.size > MAX_BYTES) return tooLarge();

  try {
    const result = await addPhoto(
      photoStore(db),
      Buffer.from(await file.arrayBuffer()),
      Object.fromEntries(formData),
      user.id,
    );
    if ("error" in result) return refuse(result.error);
    return Response.json({ ok: true, media: result });
  } catch (err) {
    // The details can name server paths, so they only go to the log.
    console.error(err);
    return refuse(
      "the picture could not be saved. it may be damaged or too large.",
      500,
    );
  }
}
