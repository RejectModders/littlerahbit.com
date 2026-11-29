import Link from "next/link";
import { notFound } from "next/navigation";

import { DiaryForm } from "@/components/admin/diary-form";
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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href="/admin/diary"
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to my diary
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">edit entry</h1>
      <DiaryForm
        key={entry.id}
        entry={{
          id: entry.id,
          date: entry.publishedAt?.toISOString().slice(0, 10) ?? "",
          title: entry.title ?? "",
          body: entry.body,
          photos: entry.media.map(({ media }) => ({
            mediaId: media.id,
            src: media.variants.sm,
          })),
        }}
      />
    </div>
  );
}
