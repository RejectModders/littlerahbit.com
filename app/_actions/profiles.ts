"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { profilePageOf, type ProfileKind } from "@/lib/profile-types";
import { deleteProfile, saveProfile } from "@/lib/profiles";
import { getAdmin, SIGNED_OUT } from "@/lib/session";

function done(kind: ProfileKind, result: "saved" | "deleted"): never {
  revalidatePath("/", "layout");
  redirect(`/admin/profiles/${profilePageOf(kind)}?${result}=1`);
}

export async function saveProfileAction(input: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const errors = await saveProfile(db, input);
  if (errors.length > 0) return errors;
  // A save without errors means the kind was checked.
  done((input as { kind: ProfileKind }).kind, "saved");
}

export async function deleteProfileAction(id: unknown) {
  if (!(await getAdmin())) return SIGNED_OUT;
  const parsed = diaryId.safeParse(id);
  const kind = parsed.success
    ? await deleteProfile(db, parsed.data)
    : undefined;
  if (!kind) return ["that profile could not be found."];
  done(kind, "deleted");
}
