import { notFound } from "next/navigation";

import { AdminPage } from "@/components/admin/page-parts";
import { WishForm } from "@/components/admin/wish-form";
import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { requireAdmin } from "@/lib/session";
import { categoriesOf, getWish, listWishes } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EditWishPage({ params }: Props) {
  await requireAdmin();
  const id = diaryId.safeParse((await params).id);
  const wish = id.success ? await getWish(db, id.data) : undefined;
  if (!wish) notFound();
  const categories = categoriesOf(await listWishes(db));

  return (
    <AdminPage
      title="edit wish"
      back={{ href: "/admin/wishlist", label: "wishlist" }}
    >
      <WishForm
        key={wish.id}
        categories={categories}
        wish={{
          id: wish.id,
          title: wish.title,
          description: wish.description,
          price: wish.price,
          category: wish.category,
          purchased: wish.purchased,
          photos: wish.media
            ? [{ mediaId: wish.media.id, src: wish.media.variants.sm }]
            : [],
        }}
      />
    </AdminPage>
  );
}
