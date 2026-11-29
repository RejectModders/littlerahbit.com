import Link from "next/link";

import {
  AddLink,
  AdminPage,
  CARD,
  LIFT,
  PageSettingsLink,
  PageStatus,
} from "@/components/admin/page-parts";
import { Blossom, Posy } from "@/components/site/decorations";
import { EmptyNote } from "@/components/site/empty-note";
import { db } from "@/lib/db/client";
import { findPage } from "@/lib/pages";
import { OWN_FOLDERS, ownFolder } from "@/lib/photo-types";
import { listPhotos } from "@/lib/photos";
import { requireAdmin } from "@/lib/session";
import { chip, cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{
    album?: string;
    added?: string;
    saved?: string;
    deleted?: string;
  }>;
};

export default async function AdminPhotosPage({ searchParams }: Props) {
  await requireAdmin();
  const { album, added, saved, deleted } = await searchParams;
  const [all, section] = await Promise.all([
    listPhotos(db),
    findPage(db, "gallery"),
  ]);

  const folders = new Set(all.flatMap((p) => (p.folder ? [p.folder] : [])));
  const own = Object.entries(OWN_FOLDERS).flatMap(([value, name]) =>
    folders.delete(value) ? [{ value, label: `${name} pictures` }] : [],
  );
  const filters = [
    { value: undefined, label: "all" },
    ...[...folders]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name })),
    ...own,
  ];
  // "all" means the gallery. Pictures for one page have their own buttons.
  const shown = all.filter((p) =>
    album ? p.folder === album : !ownFolder(p.folder),
  );
  const addedCount = Number(added) || 0;
  const message = addedCount
    ? `added ${addedCount} ${addedCount === 1 ? "picture" : "pictures"}.`
    : saved
      ? "changes saved."
      : deleted
        ? "picture deleted."
        : undefined;
  // Flower tiles fill the last row: two across on phones, four on wide screens.
  const spare = (columns: number) =>
    (columns - (shown.length % columns)) % columns;

  return (
    <AdminPage title="my photos">
      <PageStatus message={message} section={section} />
      <AddLink href="/admin/photos/new">add photos</AddLink>

      {filters.length > 1 ? (
        <nav aria-label="albums">
          <ul className="flex flex-wrap gap-2">
            {filters.map((filter) => {
              const active = filter.value === album;
              return (
                <li key={filter.label} className="max-w-full">
                  <Link
                    href={
                      filter.value
                        ? `/admin/photos?album=${encodeURIComponent(filter.value)}`
                        : "/admin/photos"
                    }
                    aria-current={active ? "true" : undefined}
                    className={chip(active)}
                  >
                    {filter.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}

      {shown.length === 0 ? (
        <EmptyNote title="no pictures here yet">
          the ones you add will show up here.
        </EmptyNote>
      ) : (
        <ul className="grid grid-cols-2 gap-3 min-[1000px]:grid-cols-4">
          {shown.map((photo) => (
            <li key={photo.id} className="min-w-0">
              <Link
                href={`/admin/photos/${photo.id}`}
                className={cn(
                  CARD,
                  LIFT,
                  "flex h-full flex-col gap-2 p-2 text-center md:p-2",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.variants.sm}
                  alt=""
                  loading="lazy"
                  className="bg-secondary h-40 w-full rounded-2xl object-contain"
                />
                <span className="font-script text-heading script-room line-clamp-2 text-2xl leading-tight font-bold wrap-anywhere">
                  {photo.caption || photo.altText || "no caption yet"}
                </span>
              </Link>
            </li>
          ))}
          {Array.from({ length: spare(4) }, (_, i) => (
            <li
              key={`spare-${i}`}
              aria-hidden="true"
              className={cn(
                "border-orchid bg-secondary min-h-40 place-items-center rounded-[24px] border-2 border-dashed",
                i < spare(2) ? "grid" : "hidden min-[1000px]:grid",
              )}
            >
              {i % 2 === 0 ? (
                <Blossom className="size-16" />
              ) : (
                <Posy className="size-14" />
              )}
            </li>
          ))}
        </ul>
      )}

      <PageSettingsLink section={section}>
        change the page title, write notes or hide the page
      </PageSettingsLink>
    </AdminPage>
  );
}
