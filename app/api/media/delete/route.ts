import { revalidatePath } from "next/cache";

import { auth } from "@/lib/auth";
import { deleteMedia } from "@/lib/uploads";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as { id?: string } | null;
  if (!body?.id) {
    return Response.json({ error: "Missing id" }, { status: 400 });
  }

  await deleteMedia(body.id);

  revalidatePath("/admin/media");
  revalidatePath("/");
  return Response.json({ ok: true });
}
