import { db } from "@/lib/db/client";
import { addPhoto } from "@/lib/photos";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getAdmin } from "@/lib/session";
import { photoStore } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 15 * 1024 * 1024);

// Room for a large pick from the camera roll, which uploads one at a time.
const allowUpload = createRateLimiter(100, 60_000);

const refuse = (error: string, status = 400) =>
  Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await getAdmin();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!allowUpload(clientIp(req.headers))) {
    return new Response("Too many uploads. Try again in a minute.", {
      status: 429,
    });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return refuse("Invalid form data.");
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return refuse("No file provided.");
  }
  if (file.size > MAX_BYTES) {
    return refuse(
      `File too large. Max ${Math.round(MAX_BYTES / 1024 / 1024)} MB.`,
      413,
    );
  }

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
      "The picture could not be saved. It may be damaged or too large.",
      500,
    );
  }
}
