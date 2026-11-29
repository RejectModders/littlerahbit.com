import Link from "next/link";
import { notFound } from "next/navigation";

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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href="/admin/wishlist"
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to wishlist
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">edit wish</h1>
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
    </div>
  );
}
