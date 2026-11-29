import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

/** The signed-in user, or null. Every admin action and page asks here. */
export async function getAdmin() {
  const session = await auth();
  return session?.user ?? null;
}

export async function requireAdmin() {
  const user = await getAdmin();
  if (!user) redirect("/admin/login");
  return user;
}
