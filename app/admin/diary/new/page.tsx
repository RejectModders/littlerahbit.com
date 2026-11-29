import Link from "next/link";

import { DiaryForm } from "@/components/admin/diary-form";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NewDiaryEntryPage() {
  await requireAdmin();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href="/admin/diary"
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to my diary
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">write</h1>
      <DiaryForm />
    </div>
  );
}
