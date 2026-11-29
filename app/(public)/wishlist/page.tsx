import { Check, Heart } from "lucide-react";
import { notFound } from "next/navigation";

import { Sparkle } from "@/components/site/decorations";
import { EmptyNote } from "@/components/site/empty-note";
import { EVEN_GRID, EVEN_ITEM, PageFrame } from "@/components/site/page-frame";
import { ProfilePhotos } from "@/components/site/profile-photos";
import { db } from "@/lib/db/client";
import { publicPage } from "@/lib/pages";
import { viewerPhoto } from "@/lib/photo-types";
import { cn } from "@/lib/utils";
import { groupWishes, listWishes } from "@/lib/wishlist";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "wishlist",
  description: "the things amanda is dreaming about.",
  alternates: { canonical: "/wishlist" },
};

export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const page = await publicPage(db, "wishlist");
  if (!page) notFound();
  const { section } = page;
  const groups = groupWishes(await listWishes(db));

  return (
    <PageFrame
      title={section?.title ?? "wishlist"}
      subtitle={section?.subtitle ?? "things i am dreaming about."}
      description={section?.description}
    >
      {groups.length === 0 ? (
        <EmptyNote title="no wishes just yet">
          the list is still being dreamed up. come back soon.
        </EmptyNote>
      ) : (
        groups.map(({ category, wishes }) => (
          <section key={category} className="flex flex-col gap-3">
            <h2 className="text-[38px] leading-tight font-bold wrap-anywhere">
              {category ||
                (groups.length === 1 ? "all my wishes" : "everything else")}
            </h2>
            {/* No entrance animation: its transform would trap the picture viewer. */}
            <ul className={EVEN_GRID}>
              {wishes.map((wish) => (
                <li key={wish.id} className={EVEN_ITEM}>
                  <article className="bg-card border-orchid flex h-full flex-col gap-3 rounded-[28px] border-2 border-dashed p-4 leading-relaxed wrap-anywhere">
                    {wish.media ? (
                      <ProfilePhotos
                        photos={[
                          viewerPhoto(wish.media, `picture of ${wish.title}`),
                        ]}
                      />
                    ) : (
                      <div className="from-lilac to-accent grid h-28 place-items-center rounded-[20px] bg-linear-135">
                        <Sparkle />
                      </div>
                    )}
                    <h3 className="text-[34px] leading-tight font-bold">
                      {wish.title}
                    </h3>
                    {wish.description ? (
                      <p className="whitespace-pre-wrap">{wish.description}</p>
                    ) : null}
                    {wish.price ? (
                      <p className="text-berry font-bold">
                        price: {wish.price}
                      </p>
                    ) : null}
                    <p
                      className={cn(
                        "mt-auto flex items-center gap-2 self-start rounded-full px-4 py-2 font-bold",
                        wish.purchased
                          ? "bg-secondary text-heading"
                          : "bg-accent text-accent-foreground",
                      )}
                    >
                      {wish.purchased ? (
                        <Check className="size-5" aria-hidden="true" />
                      ) : (
                        <Heart className="size-5" aria-hidden="true" />
                      )}
                      {wish.purchased ? "purchased" : "still wanted"}
                    </p>
                  </article>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </PageFrame>
  );
}
