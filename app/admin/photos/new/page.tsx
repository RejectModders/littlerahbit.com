import Link from "next/link";

import { PhotoAddForm } from "@/components/admin/photo-add-form";
import { db } from "@/lib/db/client";
import { listAlbums } from "@/lib/photos";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AddPhotosPage() {
  await requireAdmin();
  const albums = await listAlbums(db);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href="/admin/photos"
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to my photos
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">add photos</h1>
      <PhotoAddForm albums={albums} />
    </div>
  );
}
