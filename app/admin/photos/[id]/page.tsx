import { notFound } from "next/navigation";

import { AdminPage } from "@/components/admin/page-parts";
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
    <AdminPage
      title="edit picture"
      back={{
        href: folder
          ? `/admin/photos?album=${encodeURIComponent(folder)}`
          : "/admin/photos",
        label: "my photos",
      }}
    >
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
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.variants.md}
          alt={photo.altText || photo.caption || "the picture being edited"}
          width={photo.width}
          height={photo.height}
          className="bg-secondary max-h-[50vh] w-full rounded-2xl object-contain"
        />
        {folder ? (
          <p className="bg-accent text-accent-foreground rounded-2xl p-4">
            this is a {OWN_FOLDERS[folder]} picture. it stays out of your
            gallery.
          </p>
        ) : null}
      </PhotoEditForm>
    </AdminPage>
  );
}
