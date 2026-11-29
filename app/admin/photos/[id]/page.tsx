import Link from "next/link";
import { notFound } from "next/navigation";

import { PhotoEditForm } from "@/components/admin/photo-edit-form";
import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { diaryUses, getPhoto, listAlbums } from "@/lib/photos";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EditPhotoPage({ params }: Props) {
  await requireAdmin();
  const id = diaryId.safeParse((await params).id);
  const photo = id.success ? await getPhoto(db, id.data) : undefined;
  if (!photo) notFound();
  const [albums, uses] = await Promise.all([
    listAlbums(db),
    diaryUses(db, photo.id),
  ]);
  const diary = photo.folder === "diary";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href={diary ? "/admin/photos?album=diary" : "/admin/photos"}
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to my photos
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">edit picture</h1>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.variants.md}
        alt={photo.altText || photo.caption || "The picture being edited"}
        width={photo.width}
        height={photo.height}
        className="bg-secondary max-h-[50vh] w-full rounded-2xl object-contain"
      />
      {diary ? (
        <p className="bg-accent text-accent-foreground rounded-2xl p-4">
          This is a diary picture. It stays out of your gallery.
        </p>
      ) : null}
      <PhotoEditForm
        key={photo.id}
        photo={{
          id: photo.id,
          album: photo.folder ?? "",
          caption: photo.caption ?? "",
          description: photo.description ?? "",
          diary,
        }}
        albums={albums}
        uses={uses}
      />
    </div>
  );
}
