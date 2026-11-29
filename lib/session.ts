import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";

// Returned by actions instead of redirecting, so the form keeps what was typed.
export const SIGNED_OUT = [
  "you have been signed out. sign in again in a new tab, then try again.",
];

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
