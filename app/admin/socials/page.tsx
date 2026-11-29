import Link from "next/link";

import { PageSettingsLink, PageStatus } from "@/components/admin/page-parts";
import { SocialsForm } from "@/components/admin/socials-form";
import { db } from "@/lib/db/client";
import { findPage } from "@/lib/pages";
import { requireAdmin } from "@/lib/session";
import { listSocials } from "@/lib/socials";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ saved?: string }> };

export default async function AdminSocialsPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved } = await searchParams;
  const [section, accounts] = await Promise.all([
    findPage(db, "socials"),
    listSocials(db),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-[42px] leading-tight font-bold">socials</h1>
      <PageStatus
        message={saved ? "Accounts saved." : undefined}
        section={section}
      />
      <Link
        href="/socials"
        className="inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4"
      >
        See the page
      </Link>
      {/* Starts over from what was stored, so dropped blank rows disappear. */}
      <SocialsForm key={JSON.stringify(accounts)} accounts={accounts} />
      <PageSettingsLink section={section} />
    </div>
  );
}
