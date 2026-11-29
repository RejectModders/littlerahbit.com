import { DiaryForm } from "@/components/admin/diary-form";
import { AdminPage } from "@/components/admin/page-parts";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NewDiaryEntryPage() {
  await requireAdmin();

  return (
    <AdminPage title="write" back={{ href: "/admin/diary", label: "my diary" }}>
      <DiaryForm />
    </AdminPage>
  );
}
