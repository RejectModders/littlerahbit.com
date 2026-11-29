import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { ownFolder, PROFILE_FOLDER } from "@/lib/photo-types";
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
  const all = await listPhotos(db);

  const folders = new Set(all.flatMap((p) => (p.folder ? [p.folder] : [])));
  const hasDiary = folders.delete("diary");
  const hasProfiles = folders.delete(PROFILE_FOLDER);
  const filters = [
    { value: undefined, label: "All" },
    ...[...folders]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({ value: name, label: name })),
    ...(hasDiary ? [{ value: "diary", label: "Diary pictures" }] : []),
    ...(hasProfiles
      ? [{ value: PROFILE_FOLDER, label: "Profile pictures" }]
      : []),
  ];
  // "All" means the gallery. Diary and profile pictures have their own buttons.
  const shown = all.filter((p) =>
    album ? p.folder === album : !ownFolder(p.folder),
  );
  const addedCount = Number(added) || 0;
  const message = addedCount
    ? `Added ${addedCount} ${addedCount === 1 ? "picture" : "pictures"}.`
    : saved
      ? "Changes saved."
      : deleted
        ? "Picture deleted."
        : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-[42px] leading-tight font-bold">my photos</h1>

      {message ? (
        <p role="status" className="bg-secondary rounded-2xl p-4 font-bold">
          {message}
        </p>
      ) : null}

      <Link
        href="/admin/photos/new"
        className={cn(
          buttonVariants(),
          "min-h-[76px] rounded-3xl text-[19px] font-bold",
        )}
      >
        Add photos
      </Link>

      {filters.length > 1 ? (
        <nav aria-label="Albums">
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
        <p>No pictures here yet. The ones you add will show up here.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 min-[480px]:grid-cols-3">
          {shown.map((photo) => (
            <li key={photo.id} className="min-w-0">
              <Link
                href={`/admin/photos/${photo.id}`}
                className="bg-card border-border flex h-full flex-col gap-1 rounded-[20px] border p-2 text-center hover:shadow-lg"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.variants.thumb}
                  alt=""
                  loading="lazy"
                  className="bg-secondary aspect-square w-full rounded-xl object-contain"
                />
                <span className="line-clamp-2 text-sm font-bold wrap-anywhere">
                  {photo.caption || photo.altText || "No caption yet"}
                </span>
                <span className="text-primary mt-auto text-sm font-bold underline underline-offset-4">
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
