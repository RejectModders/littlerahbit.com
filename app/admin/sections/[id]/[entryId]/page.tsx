import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

import { EntryForm } from "@/components/admin/entry-form";
import { AdminPage } from "@/components/admin/page-parts";
import { listPageEntries } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { sections } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string; entryId: string }> };

export default async function EditEntryPage({ params }: Props) {
  await requireAdmin();
  const { id, entryId } = await params;
  const section = await db.query.sections.findFirst({
    where: eq(sections.id, id),
  });
  if (!section || section.kind === "diary") notFound();
  const entry = (await listPageEntries(db, section)).find(
    (part) => part.id === entryId,
  );
  if (!entry) notFound();
  const note = section.slug === "gallery";

  return (
    <AdminPage
      title={note ? "edit note" : "edit this part"}
      back={{ href: `/admin/sections/${id}`, label: section.title }}
    >
      <EntryForm
        key={entry.id}
        sectionId={id}
        note={note}
        entry={{
          id: entry.id,
          title: entry.title ?? "",
          body: entry.body,
          date: entry.publishedAt?.toISOString().slice(0, 10) ?? "",
          sortOrder: entry.sortOrder,
          photos: entry.media.map(({ media }) => ({
            mediaId: media.id,
            src: media.variants.sm,
          })),
        }}
      />
    </AdminPage>
  );
}
