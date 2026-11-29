import Link from "next/link";
import { notFound } from "next/navigation";

import { PhotoEditForm } from "@/components/admin/photo-edit-form";
import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { OWN_FOLDERS, ownFolder } from "@/lib/photo-types";
import { getPhoto, listAlbums, photoUses } from "@/lib/photos";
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
    photoUses(db, photo.id),
  ]);
  const folder = ownFolder(photo.folder) ? photo.folder : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href={
          folder
            ? `/admin/photos?album=${encodeURIComponent(folder)}`
            : "/admin/photos"
        }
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
      {folder ? (
        <p className="bg-accent text-accent-foreground rounded-2xl p-4">
          This is a {OWN_FOLDERS[folder].toLowerCase()} picture. It stays out of
          your gallery.
        </p>
      ) : null}
      <PhotoEditForm
        key={photo.id}
        photo={{
          id: photo.id,
          album: photo.folder ?? "",
          caption: photo.caption ?? "",
          description: photo.description ?? "",
          noAlbum: folder !== null,
        }}
        albums={albums}
        uses={uses}
      />
    </div>
  );
}
