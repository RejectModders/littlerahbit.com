import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { EntryForm } from "@/components/admin/entry-form";
import { AdminPage } from "@/components/admin/page-parts";
import { db } from "@/lib/db/client";
import { sections } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export default async function NewEntryPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const section = await db.query.sections.findFirst({
    where: eq(sections.id, id),
  });
  if (!section || section.kind === "diary") notFound();
  const note = section.slug === "gallery";

  return (
    <AdminPage
      title={note ? "add a note" : "add to your page"}
      back={{ href: `/admin/sections/${id}`, label: section.title }}
    >
      <EntryForm sectionId={id} note={note} />
    </AdminPage>
  );
}
