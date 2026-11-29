import { notFound } from "next/navigation";

import { DiaryPhotos } from "@/components/site/diary-photos";
import { db } from "@/lib/db/client";
import { findDiary, formatDiaryDate, listDiary } from "@/lib/diary";
import { cn } from "@/lib/utils";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "diary / logs",
  description: "amanda's diary: little notes about her days.",
  alternates: { canonical: "/diary" },
};

export const dynamic = "force-dynamic";

// The ruled lines repeat every 32px, so all text keeps a 32px line height.
const PAGE =
  "bg-ruled shadow-primary/15 scroll-mt-4 rounded-[20px] border-l-4 border-double px-5 py-8 leading-8 wrap-anywhere shadow-lg min-[720px]:px-8";

export default async function DiaryPage() {
  const [diary, list] = await Promise.all([
    findDiary(db),
    listDiary(db, { publicOnly: true }),
  ]);
  if (diary && !diary.published) notFound();

  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 pb-12">
      <header className="rise">
        <h1 className="text-[44px] leading-tight font-bold wrap-anywhere min-[720px]:text-6xl">
          {diary?.title ?? "dear diary"}
        </h1>
        {diary?.subtitle ? (
          <p className="wrap-anywhere">{diary.subtitle}</p>
        ) : null}
        {diary?.description ? (
          <p className="wrap-anywhere whitespace-pre-wrap">
            {diary.description}
          </p>
        ) : null}
      </header>

      {list.length === 0 ? (
        <div className={cn(PAGE, "border-rose")}>
          <h2 className="text-[34px] leading-8 font-bold">a fresh page</h2>
          <p>nothing is written here yet. come back soon.</p>
        </div>
      ) : (
        list.map((entry, i) => (
          <article
            key={entry.id}
            id={`entry-${entry.id}`}
            className={cn(PAGE, i % 2 === 0 ? "border-rose" : "border-orchid")}
          >
            <p className="text-berry text-sm leading-8 font-bold">
              <time dateTime={entry.publishedAt!.toISOString().slice(0, 10)}>
                {formatDiaryDate(entry.publishedAt!)}
              </time>
            </p>
            <h2 className="text-[32px] leading-8 font-bold">{entry.title}</h2>
            <p className="whitespace-pre-wrap">{entry.body}</p>
            {entry.media.length > 0 ? (
              <DiaryPhotos
                photos={entry.media.map(({ media }, n) => ({
                  src: media.variants.lg,
                  preview: media.variants.md,
                  alt: media.altText ?? `picture ${n + 1} from ${entry.title}`,
                  width: media.width,
                  height: media.height,
                  caption: media.caption ?? undefined,
                }))}
              />
            ) : null}
          </article>
        ))
      )}
    </div>
  );
}
