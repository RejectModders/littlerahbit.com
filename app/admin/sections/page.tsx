import {
  AddLink,
  AdminPage,
  CardList,
  CardRow,
  PageStatus,
  Pill,
  ShownPill,
} from "@/components/admin/page-parts";
import { EmptyNote } from "@/components/site/empty-note";
import { isCustomPage } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { ensurePeoplePage } from "@/lib/profiles";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ deleted?: string }> };

const HEADING = "pt-2 text-[34px] leading-tight font-bold";

export default async function AdminSectionsPage({ searchParams }: Props) {
  await requireAdmin();
  const { deleted } = await searchParams;
  await ensurePeoplePage(db);
  const all = await db.query.sections.findMany({
    orderBy: (s, { asc }) => [asc(s.sortOrder), asc(s.createdAt)],
    with: {
      entries: {
        columns: { id: true },
        with: {
          media: { with: { media: { columns: { variants: true } } } },
        },
      },
    },
  });
  const rows = (pages: typeof all) => (
    <CardList>
      {pages.map((page) => (
        <CardRow
          key={page.id}
          href={`/admin/sections/${page.id}`}
          image={
            page.entries.flatMap((entry) => entry.media)[0]?.media.variants
              .thumb
          }
          title={page.title}
        >
          <span className="flex flex-wrap gap-2">
            <ShownPill shown={page.published} />
            {isCustomPage(page) && page.entries.length > 0 ? (
              <Pill>
                {page.entries.length}{" "}
                {page.entries.length === 1 ? "part" : "parts"}
              </Pill>
            ) : null}
          </span>
        </CardRow>
      ))}
    </CardList>
  );
  const own = all.filter(isCustomPage);

  return (
    <AdminPage title="your pages">
      <PageStatus message={deleted ? "page deleted." : undefined} />

      <h2 className={HEADING}>pages you made</h2>
      <AddLink href="/admin/sections/new">make a new page</AddLink>
      {own.length === 0 ? (
        <EmptyNote title="no pages of your own yet">
          the ones you make are linked at the bottom of your site.
        </EmptyNote>
      ) : (
        rows(own)
      )}

      <h2 className={HEADING}>pages on your menu</h2>
      {rows(all.filter((page) => !isCustomPage(page)))}
    </AdminPage>
  );
}
