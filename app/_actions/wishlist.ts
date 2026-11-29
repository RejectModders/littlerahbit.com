"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { getAdmin, SIGNED_OUT } from "@/lib/session";
import { deleteWish, saveWish } from "@/lib/wishlist";

function done(result: "saved" | "deleted"): never {
  revalidatePath("/", "layout");
  redirect(`/admin/wishlist?${result}=1`);
}

export async function saveWishAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await saveWish(db, input);
  if (errors.length > 0) return errors;
  done("saved");
}

export async function deleteWishAction(id: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const parsed = diaryId.safeParse(id);
  if (!parsed.success || !(await deleteWish(db, parsed.data))) {
    return ["that wish could not be found."];
  }
  done("deleted");
}
