"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { deletePhoto, updatePhoto } from "@/lib/photos";
import { getAdmin, SIGNED_OUT } from "@/lib/session";
import { photoStore } from "@/lib/uploads";

export async function savePhotoAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await updatePhoto(db, input);
  if (errors.length > 0) return errors;
  revalidatePath("/", "layout");
  redirect("/admin/photos?saved=1");
}

export async function deletePhotoAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await deletePhoto(photoStore(db), input);
  // Also on refusal, so the warning shows the current number.
  revalidatePath("/", "layout");
  if (errors.length > 0) return errors;
  redirect("/admin/photos?deleted=1");
}
