"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  deletePage,
  deletePageEntry,
  savePage,
  savePageEntry,
} from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { getAdmin, SIGNED_OUT } from "@/lib/session";

function done(to: string): never {
  revalidatePath("/", "layout");
  redirect(to);
}

export async function savePageAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await savePage(db, input);
  if (errors.length > 0) return errors;
  // A save without errors means the id was checked.
  done(`/admin/sections/${(input as { id: string }).id}?saved=1`);
}

export async function deletePageAction(id: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const parsed = diaryId.safeParse(id);
  if (!parsed.success || !(await deletePage(db, parsed.data))) {
    return ["that page could not be deleted."];
  }
  done("/admin/sections?deleted=1");
}

export async function savePageEntryAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await savePageEntry(db, input);
  if (errors.length > 0) return errors;
  done(`/admin/sections/${(input as { sectionId: string }).sectionId}?saved=1`);
}

export async function deletePageEntryAction(id: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const parsed = diaryId.safeParse(id);
  const sectionId = parsed.success
    ? await deletePageEntry(db, parsed.data)
    : undefined;
  if (!sectionId) return ["that could not be found."];
  done(`/admin/sections/${sectionId}?deleted=1`);
}
