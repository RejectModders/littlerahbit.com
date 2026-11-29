import Link from "next/link";

import {
  AddLink,
  AdminPage,
  CardList,
  CardRow,
  PageSettingsLink,
  PageStatus,
  Pill,
  TEXT_LINK,
} from "@/components/admin/page-parts";
import { EmptyNote } from "@/components/site/empty-note";
import { db } from "@/lib/db/client";
import { findPage } from "@/lib/pages";
import { requireAdmin } from "@/lib/session";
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
    <AdminPage title="wishlist">
      <PageStatus
        message={saved ? "wish saved." : deleted ? "wish deleted." : undefined}
        section={section}
      />
      <AddLink href="/admin/wishlist/new">add a wish</AddLink>

      {wishes.length === 0 ? (
        <EmptyNote title="no wishes yet">
          the ones you add will show up here.
        </EmptyNote>
      ) : (
        <CardList>
          {wishes.map((wish) => (
            <CardRow
              key={wish.id}
              href={`/admin/wishlist/${wish.id}`}
              image={wish.media?.variants.thumb}
              title={wish.title}
            >
              <Pill tone={wish.purchased ? "mist" : "petal"}>
                {wish.purchased ? "purchased" : "still wanted"}
              </Pill>
            </CardRow>
          ))}
        </CardList>
      )}

      <Link href="/wishlist" className={TEXT_LINK}>
        see the page
      </Link>
      <PageSettingsLink section={section} />
    </AdminPage>
  );
}
