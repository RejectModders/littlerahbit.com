import Link from "next/link";

import type { Section } from "@/lib/db/schema";

/** What just happened, and whether visitors can see the page. */
export function PageStatus({
  message,
  section,
}: {
  message?: string;
  section?: Section;
}) {
  return (
    <>
      {message ? (
        <p role="status" className="bg-secondary rounded-2xl p-4 font-bold">
          {message}
        </p>
      ) : null}
      {section && !section.published ? (
        <p className="bg-accent text-accent-foreground rounded-2xl p-4">
          This page is hidden from visitors.
        </p>
      ) : null}
    </>
  );
}

export function PageSettingsLink({ section }: { section?: Section }) {
  if (!section) return null;
  return (
    <Link
      href={`/admin/sections/${section.id}`}
      className="inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4"
    >
      Change the page title or hide the page
    </Link>
  );
}
