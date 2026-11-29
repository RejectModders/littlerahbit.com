import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { ensureDiary, formatDiaryDate, listDiary } from "@/lib/diary";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ saved?: string; deleted?: string }>;
};

export default async function AdminDiaryPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved, deleted } = await searchParams;
  const diary = await ensureDiary(db);
  const list = await listDiary(db);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-[42px] leading-tight font-bold">my diary</h1>

      {saved || deleted ? (
        <p role="status" className="bg-secondary rounded-2xl p-4 font-bold">
          {saved ? "Saved to your diary." : "Entry deleted."}
        </p>
      ) : null}
      {diary.published ? null : (
        <p className="bg-accent text-accent-foreground rounded-2xl p-4">
          Your diary page is hidden from visitors.{" "}
          <Link
            href={`/admin/sections/${diary.id}`}
            className="inline-flex min-h-11 items-center font-bold underline underline-offset-4"
          >
            Change this
          </Link>
        </p>
      )}

      <Link
        href="/admin/diary/new"
        className={cn(
          buttonVariants(),
          "min-h-[76px] rounded-3xl text-[19px] font-bold",
        )}
      >
        Write a new entry
      </Link>

      {list.length === 0 ? (
        <p>No entries yet. Your first one will show up here.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((entry) => (
            <li key={entry.id}>
              <Link
                href={`/admin/diary/${entry.id}`}
                className="bg-card border-border block rounded-[20px] border p-4 wrap-anywhere hover:shadow-lg"
              >
                <span className="text-berry block text-sm font-bold">
                  {entry.publishedAt
                    ? formatDiaryDate(entry.publishedAt)
                    : "Hidden until you give it a date"}
                </span>
                <strong className="font-script text-heading block text-[28px] leading-tight">
                  {entry.title || "Untitled"}
                </strong>
                <span className="text-primary text-sm font-bold underline underline-offset-4">
                  Edit or delete
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
