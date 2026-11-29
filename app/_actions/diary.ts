"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { deleteDiaryEntry, diaryId, saveDiaryEntry } from "@/lib/diary";
import { getAdmin } from "@/lib/session";

// Returned instead of redirecting, so the form keeps what was typed.
const SIGNED_OUT = [
  "You have been signed out. Sign in again in a new tab, then try again.",
];

export async function saveDiaryAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await saveDiaryEntry(db, input);
  if (errors.length > 0) return errors;
  revalidatePath("/", "layout");
  redirect("/admin/diary?saved=1");
}

export async function deleteDiaryAction(id: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const parsed = diaryId.safeParse(id);
  if (!parsed.success) return ["That entry could not be found."];
  await deleteDiaryEntry(db, parsed.data);
  revalidatePath("/", "layout");
  redirect("/admin/diary?deleted=1");
}
