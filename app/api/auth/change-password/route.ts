import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";

import { signOut } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { deviceCookie } from "@/lib/known-device";
import { changePassword } from "@/lib/password";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getAdmin } from "@/lib/session";

const schema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(12),
});

// Bounds guessing the current password from a signed-in device.
const allowAttempt = createRateLimiter(10, 15 * 60_000);

export async function POST(req: Request) {
  const admin = await getAdmin();
  if (!admin) {
    return new Response("unauthorized", { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    currentPassword?: string;
    newPassword?: string;
  } | null;
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "use at least 12 characters." },
      { status: 400 },
    );
  }
  // bcrypt only reads the first 72 bytes, so a longer password would be a lie.
  if (Buffer.byteLength(parsed.data.newPassword) > 72) {
    return Response.json(
      { error: "that password is too long. try a shorter one." },
      { status: 400 },
    );
  }
  if (!allowAttempt(clientIp(req.headers))) {
    return Response.json(
      { error: "too many tries. wait 15 minutes." },
      { status: 429 },
    );
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, admin.id),
  });
  if (!user?.passwordHash) {
    return Response.json({ error: "account not found" }, { status: 404 });
  }

  const bcrypt = await import("bcryptjs");
  const ok = await bcrypt.compare(
    parsed.data.currentPassword,
    user.passwordHash,
  );
  if (!ok) {
    return Response.json(
      { error: "your current password is not right." },
      { status: 403 },
    );
  }

  await changePassword(db, user.id, parsed.data.newPassword);
  // Every session is now stale, this one too: clear its cookie.
  await signOut({ redirect: false });
  // The change voided this browser's device cookie, and the owner is about to
  // sign in again, so give it a new one.
  (await cookies()).set(
    ...(await deviceCookie({
      id: user.id,
      passwordVersion: user.passwordVersion + 1,
    })),
  );

  return Response.json({ ok: true });
}
