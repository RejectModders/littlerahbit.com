"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { saveAbout } from "@/lib/about";
import { db } from "@/lib/db/client";
import { getAdmin, SIGNED_OUT } from "@/lib/session";

export async function saveAboutAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await saveAbout(db, input);
  if (errors.length > 0) return errors;
  revalidatePath("/", "layout");
  redirect("/admin/about?saved=1");
}
