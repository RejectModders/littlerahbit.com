import { AdminPage } from "@/components/admin/page-parts";
import { WishForm } from "@/components/admin/wish-form";
import { db } from "@/lib/db/client";
import { requireAdmin } from "@/lib/session";
import { categoriesOf, listWishes } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export default async function NewWishPage() {
  await requireAdmin();
  const categories = categoriesOf(await listWishes(db));

  return (
    <AdminPage
      title="add a wish"
      back={{ href: "/admin/wishlist", label: "wishlist" }}
    >
      <WishForm categories={categories} />
    </AdminPage>
  );
}
