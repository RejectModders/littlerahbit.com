import Link from "next/link";

import { WishForm } from "@/components/admin/wish-form";
import { db } from "@/lib/db/client";
import { requireAdmin } from "@/lib/session";
import { categoriesOf, listWishes } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

export default async function NewWishPage() {
  await requireAdmin();
  const categories = categoriesOf(await listWishes(db));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href="/admin/wishlist"
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to wishlist
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">add a wish</h1>
      <WishForm categories={categories} />
    </div>
  );
}
