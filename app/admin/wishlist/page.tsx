import Link from "next/link";

import { PageSettingsLink, PageStatus } from "@/components/admin/page-parts";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { findPage } from "@/lib/pages";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/utils";
import { listWishes } from "@/lib/wishlist";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ saved?: string; deleted?: string }>;
};

export default async function AdminWishlistPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved, deleted } = await searchParams;
  const [section, wishes] = await Promise.all([
    findPage(db, "wishlist"),
    listWishes(db),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-[42px] leading-tight font-bold">wishlist</h1>
      <PageStatus
        message={saved ? "Wish saved." : deleted ? "Wish deleted." : undefined}
        section={section}
      />

      <Link
        href="/admin/wishlist/new"
        className={cn(
          buttonVariants(),
          "min-h-[76px] rounded-3xl text-[19px] font-bold",
        )}
      >
        Add a wish
      </Link>

      {wishes.length === 0 ? (
        <p>No wishes yet. The ones you add will show up here.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {wishes.map((wish) => (
            <li key={wish.id}>
              <Link
                href={`/admin/wishlist/${wish.id}`}
                className="bg-card border-border flex min-h-11 items-center gap-3 rounded-[20px] border p-3 hover:shadow-lg"
              >
                {wish.media ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={wish.media.variants.thumb}
                    alt=""
                    loading="lazy"
                    className="bg-secondary size-20 shrink-0 rounded-xl object-contain"
                  />
                ) : null}
                <span className="min-w-0 wrap-anywhere">
                  <strong className="font-script text-heading block text-[28px] leading-tight">
                    {wish.title}
                  </strong>
                  <span className="block text-sm">
                    {wish.purchased ? "Purchased" : "Still wanted"}
                  </span>
                  <span className="text-primary text-sm font-bold underline underline-offset-4">
                    Edit or delete
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/wishlist"
        className="inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4"
      >
        See the page
      </Link>
      <PageSettingsLink section={section} />
    </div>
  );
}
