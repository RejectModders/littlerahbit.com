import { hash } from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    currentPassword?: string;
    newPassword?: string;
  } | null;
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid input" }, { status: 400 });
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
  });
  if (!user?.passwordHash) {
    return Response.json({ error: "Account not found" }, { status: 404 });
  }

  const bcrypt = await import("bcryptjs");
  const ok = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash,
  );
  if (!ok) {
    return Response.json(
      { error: "Current password is incorrect" },
      { status: 403 },
    );
  }

  const newHash = await hash(parsed.data.newPassword, 12);
  await db
    .update(users)
    .set({ passwordHash: newHash })
    .where(eq(users.id, user.id));

  return Response.json({ ok: true });
}
