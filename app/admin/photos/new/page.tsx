import { AdminPage } from "@/components/admin/page-parts";
import { PhotoAddForm } from "@/components/admin/photo-add-form";
import { db } from "@/lib/db/client";
import { listAlbums } from "@/lib/photos";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AddPhotosPage() {
  await requireAdmin();
  const albums = await listAlbums(db);

  return (
    <AdminPage
      title="add photos"
      back={{ href: "/admin/photos", label: "my photos" }}
    >
      <PhotoAddForm albums={albums} />
    </AdminPage>
  );
}
