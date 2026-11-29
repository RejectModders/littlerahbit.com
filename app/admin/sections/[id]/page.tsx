import { eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageForm } from "@/components/admin/page-form";
import {
  AddLink,
  AdminPage,
  CardList,
  CardRow,
  PageStatus,
  TEXT_LINK,
} from "@/components/admin/page-parts";
import { isCustomPage, listPageEntries } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { sections } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { formatDay } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Pages whose contents have their own editor.
const OWN_EDITOR: Record<string, { href: string; label: string }> = {
  diary: { href: "/admin/diary", label: "write and edit entries in my diary" },
  "about-me": { href: "/admin/about", label: "edit what is on about me" },
  people: { href: "/admin/profiles/people", label: "add and edit my people" },
  pets: { href: "/admin/profiles/pets", label: "add and edit my pets" },
  socials: { href: "/admin/socials", label: "edit my social accounts" },
  wishlist: { href: "/admin/wishlist", label: "edit my wishlist" },
};

const HEADING = "pt-2 text-[34px] leading-tight font-bold";

const COLUMN = "flex min-w-0 flex-col gap-4";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; deleted?: string }>;
};

export default async function SectionEditorPage({
  params,
  searchParams,
}: Props) {
  await requireAdmin();
  const { id } = await params;
  const { saved, deleted } = await searchParams;
  const section = await db.query.sections.findFirst({
    where: eq(sections.id, id),
  });
  if (!section) notFound();

  const isDiary = section.kind === "diary";
  const editorKey = isDiary ? "diary" : section.slug;
  const editor = Object.hasOwn(OWN_EDITOR, editorKey)
    ? OWN_EDITOR[editorKey]
    : undefined;
  const gallery = section.slug === "gallery";
  const parts = editor ? [] : await listPageEntries(db, section);

  return (
    <AdminPage
      title={section.title}
      back={{ href: "/admin/sections", label: "pages" }}
    >
      <PageStatus
        message={saved ? "saved." : deleted ? "deleted." : undefined}
        section={section}
      />
      {section.published ? (
        <Link
          href={isDiary ? "/diary" : `/${section.slug}`}
          className={TEXT_LINK}
        >
          see the page
        </Link>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 min-[1100px]:grid-cols-2">
        <div className={COLUMN}>
          {editor ? (
            <AddLink href={editor.href}>{editor.label}</AddLink>
          ) : (
            <>
              <h2 className={HEADING}>
                {gallery ? "notes under the photos" : "things on this page"}
              </h2>
              <AddLink href={`/admin/sections/${section.id}/new`}>
                {gallery ? "add a note" : "add words and pictures"}
              </AddLink>
              {parts.length > 0 ? (
                <CardList>
                  {parts.map((part) => (
                    <CardRow
                      key={part.id}
                      href={`/admin/sections/${section.id}/${part.id}`}
                      image={part.media[0]?.media.variants.thumb}
                      title={part.title || "no heading"}
                    >
                      {part.publishedAt ? (
                        <span className="text-berry text-sm font-bold">
                          {formatDay(part.publishedAt)}
                        </span>
                      ) : null}
                      {part.body ? (
                        <span className="line-clamp-2 text-sm whitespace-pre-line">
                          {part.body}
                        </span>
                      ) : null}
                    </CardRow>
                  ))}
                </CardList>
              ) : (
                <p>nothing here yet. the first one will show up here.</p>
              )}
            </>
          )}
        </div>
        <div className={COLUMN}>
          <h2 className={HEADING}>page settings</h2>
          <PageForm
            key={section.updatedAt.getTime()}
            canDelete={isCustomPage(section)}
            page={{
              id: section.id,
              title: section.title,
              subtitle: section.subtitle ?? "",
              description: section.description ?? "",
              published: section.published,
              sortOrder: section.sortOrder,
            }}
          />
        </div>
      </div>
    </AdminPage>
  );
}
