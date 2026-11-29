import Link from "next/link";
import { notFound } from "next/navigation";

import { ProfileForm } from "@/components/admin/profile-form";
import { db } from "@/lib/db/client";
import { diaryId } from "@/lib/diary";
import { isProfilePage, PROFILE_PAGES } from "@/lib/profile-types";
import { getProfile } from "@/lib/profiles";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ page: string; id: string }> };

export default async function EditProfilePage({ params }: Props) {
  await requireAdmin();
  const { page, id: rawId } = await params;
  if (!isProfilePage(page)) notFound();
  const { kind, heading } = PROFILE_PAGES[page];
  const id = diaryId.safeParse(rawId);
  const profile = id.success ? await getProfile(db, kind, id.data) : undefined;
  if (!profile) notFound();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href={`/admin/profiles/${page}`}
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to {heading}
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">edit profile</h1>
      <ProfileForm
        key={profile.id}
        kind={kind}
        profile={{
          id: profile.id,
          name: profile.name,
          relation: profile.relation,
          birthday: profile.birthday,
          description: profile.description,
          memories: profile.memories,
          dates: profile.dates,
          traits: profile.traits,
          facts: profile.facts,
          photos: profile.media.map(({ media }) => ({
            mediaId: media.id,
            src: media.variants.sm,
          })),
        }}
      />
    </div>
  );
}
