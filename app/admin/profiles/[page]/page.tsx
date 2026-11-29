import { notFound } from "next/navigation";

import {
  AddLink,
  AdminPage,
  CardList,
  CardRow,
  PageSettingsLink,
  PageStatus,
  Pill,
} from "@/components/admin/page-parts";
import { EmptyNote } from "@/components/site/empty-note";
import { db } from "@/lib/db/client";
import { isProfilePage, PROFILE_PAGES } from "@/lib/profile-types";
import {
  ensurePeoplePage,
  findProfileSection,
  listProfiles,
} from "@/lib/profiles";
import { requireAdmin } from "@/lib/session";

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
  if (kind === "person") await ensurePeoplePage(db);
  const [section, list] = await Promise.all([
    findProfileSection(db, kind),
    listProfiles(db, kind),
  ]);

  return (
    <AdminPage title={heading}>
      <PageStatus
        message={
          saved ? "profile saved." : deleted ? "profile deleted." : undefined
        }
        section={section}
      />
      <AddLink href={`/admin/profiles/${page}/new`}>add a {kind}</AddLink>

      {list.length === 0 ? (
        <EmptyNote title="no one here yet">
          the ones you add will show up here.
        </EmptyNote>
      ) : (
        <CardList>
          {list.map((profile) => (
            <CardRow
              key={profile.id}
              href={`/admin/profiles/${page}/${profile.id}`}
              image={profile.media[0]?.media.variants.thumb}
              title={profile.name}
            >
              {profile.relation ? <Pill>{profile.relation}</Pill> : null}
            </CardRow>
          ))}
        </CardList>
      )}

      <PageSettingsLink section={section} />
    </AdminPage>
  );
}
