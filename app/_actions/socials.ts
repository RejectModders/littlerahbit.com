"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { getAdmin, SIGNED_OUT } from "@/lib/session";
import { saveSocials } from "@/lib/socials";

export async function saveSocialsAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await saveSocials(db, input);
  if (errors.length > 0) return errors;
  revalidatePath("/", "layout");
  redirect("/admin/socials?saved=1");
}
