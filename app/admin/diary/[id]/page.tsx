import { notFound } from "next/navigation";

import { DiaryForm } from "@/components/admin/diary-form";
import { AdminPage } from "@/components/admin/page-parts";
import { db } from "@/lib/db/client";
import { diaryId, getDiaryEntry } from "@/lib/diary";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function EditDiaryEntryPage({ params }: Props) {
  await requireAdmin();
  const id = diaryId.safeParse((await params).id);
  const entry = id.success ? await getDiaryEntry(db, id.data) : undefined;
  if (!entry) notFound();

  return (
    <AdminPage
      title="edit entry"
      back={{ href: "/admin/diary", label: "my diary" }}
    >
      <DiaryForm
        key={entry.id}
        entry={{
          id: entry.id,
          published: entry.publishedAt !== null,
          date:
            entry.publishedAt?.toISOString().slice(0, 10) ??
            entry.draftDate ??
            "",
          title: entry.title ?? "",
          body: entry.body,
          photos: entry.media.map(({ media }) => ({
            mediaId: media.id,
            src: media.variants.sm,
          })),
        }}
      />
    </AdminPage>
  );
}
