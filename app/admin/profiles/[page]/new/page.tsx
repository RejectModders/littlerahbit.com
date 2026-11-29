import Link from "next/link";
import { notFound } from "next/navigation";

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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3">
      <Link
        href={`/admin/profiles/${page}`}
        className="inline-flex min-h-11 items-center self-start font-bold"
      >
        Back to {heading}
      </Link>
      <h1 className="text-[42px] leading-tight font-bold">add a {kind}</h1>
      <ProfileForm key={kind} kind={kind} />
    </div>
  );
}
