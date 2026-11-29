import { notFound } from "next/navigation";

import { AdminPage } from "@/components/admin/page-parts";
import { ProfileForm } from "@/components/admin/profile-form";
import { isProfilePage, PROFILE_PAGES } from "@/lib/profile-types";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ page: string }> };

export default async function NewProfilePage({ params }: Props) {
  await requireAdmin();
  const { page } = await params;
  if (!isProfilePage(page)) notFound();
  const { kind, heading } = PROFILE_PAGES[page];

  return (
    <AdminPage
      title={`add a ${kind}`}
      back={{ href: `/admin/profiles/${page}`, label: heading }}
    >
      <ProfileForm key={kind} kind={kind} />
    </AdminPage>
  );
}
