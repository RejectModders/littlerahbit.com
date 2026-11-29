import Link from "next/link";
import { notFound } from "next/navigation";

import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { isProfilePage, PROFILE_PAGES } from "@/lib/profile-types";
import { findProfileSection, listProfiles } from "@/lib/profiles";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ page: string }>;
  searchParams: Promise<{ saved?: string; deleted?: string }>;
};

export default async function AdminProfilesPage({
  params,
  searchParams,
}: Props) {
  await requireAdmin();
  const { page } = await params;
  if (!isProfilePage(page)) notFound();
  const { saved, deleted } = await searchParams;
  const { kind, heading } = PROFILE_PAGES[page];
  const [section, list] = await Promise.all([
    findProfileSection(db, kind),
    listProfiles(db, kind),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-[42px] leading-tight font-bold">{heading}</h1>

      {saved || deleted ? (
        <p role="status" className="bg-secondary rounded-2xl p-4 font-bold">
          {saved ? "Profile saved." : "Profile deleted."}
        </p>
      ) : null}
      {section && !section.published ? (
        <p className="bg-accent text-accent-foreground rounded-2xl p-4">
          This page is hidden from visitors.
        </p>
      ) : null}

      <Link
        href={`/admin/profiles/${page}/new`}
        className={cn(
          buttonVariants(),
          "min-h-[76px] rounded-3xl text-[19px] font-bold",
        )}
      >
        Add a {kind}
      </Link>

      {list.length === 0 ? (
        <p>No profiles yet. The ones you add will show up here.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((profile) => {
            const main = profile.media[0]?.media;
            return (
              <li key={profile.id}>
                <Link
                  href={`/admin/profiles/${page}/${profile.id}`}
                  className="bg-card border-border flex min-h-11 items-center gap-3 rounded-[20px] border p-3 hover:shadow-lg"
                >
                  {main ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={main.variants.thumb}
                      alt=""
                      loading="lazy"
                      className="bg-secondary size-20 shrink-0 rounded-xl object-contain"
                    />
                  ) : null}
                  <span className="min-w-0 wrap-anywhere">
                    <strong className="font-script text-heading block text-[28px] leading-tight">
                      {profile.name}
                    </strong>
                    <span className="text-primary text-sm font-bold underline underline-offset-4">
                      Edit or delete
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {section ? (
        <Link
          href={`/admin/sections/${section.id}`}
          className="inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4"
        >
          Change the page title or hide the page
        </Link>
      ) : null}
    </div>
  );
}
