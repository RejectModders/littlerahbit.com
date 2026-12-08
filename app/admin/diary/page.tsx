import {
  AddLink,
  AdminPage,
  CardList,
  CardRow,
  PageSettingsLink,
  PageStatus,
  Pill,
} from "@/components/admin/page-parts";
import { EmptyNote } from "@/components/site/empty-note";
import { db } from "@/lib/db/client";
import { ensureDiary, formatDiaryDate, listDiary } from "@/lib/diary";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ saved?: string; draft?: string; deleted?: string }>;
};

export default async function AdminDiaryPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved, draft, deleted } = await searchParams;
  const diary = await ensureDiary(db);
  const list = await listDiary(db);

  return (
    <AdminPage title="my diary">
      <PageStatus
        message={
          saved
            ? "saved to your diary."
            : draft
              ? "saved as a draft. only you can see it."
              : deleted
                ? "entry deleted."
                : undefined
        }
        section={diary}
      />
      <AddLink href="/admin/diary/new">write a new entry</AddLink>

      {list.length === 0 ? (
        <EmptyNote title="a fresh page">
          your first entry will show up here.
        </EmptyNote>
      ) : (
        <CardList>
          {list.map((entry) => (
            <CardRow
              key={entry.id}
              href={`/admin/diary/${entry.id}`}
              image={entry.media[0]?.media.variants.thumb}
              title={entry.title || "untitled"}
            >
              {entry.publishedAt ? (
                <span className="text-berry text-sm font-bold">
                  {formatDiaryDate(entry.publishedAt)}
                </span>
              ) : (
                <Pill tone="petal">draft, only you can see it</Pill>
              )}
            </CardRow>
          ))}
        </CardList>
      )}

      <PageSettingsLink section={diary} />
    </AdminPage>
  );
}
