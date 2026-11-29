import { PageForm } from "@/components/admin/page-form";
import { AdminPage } from "@/components/admin/page-parts";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function NewSectionPage() {
  await requireAdmin();
  return (
    <AdminPage
      title="a new page"
      intro="give it a name first. words and pictures come next."
      back={{ href: "/admin/sections", label: "pages" }}
    >
      <PageForm />
    </AdminPage>
  );
}
