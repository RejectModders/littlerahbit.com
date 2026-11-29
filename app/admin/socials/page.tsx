import Link from "next/link";

import {
  AdminPage,
  PageSettingsLink,
  PageStatus,
  TEXT_LINK,
} from "@/components/admin/page-parts";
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
    <AdminPage title="socials">
      <PageStatus
        message={saved ? "accounts saved." : undefined}
        section={section}
      />
      <Link href="/socials" className={TEXT_LINK}>
        see the page
      </Link>
      {/* Starts over from what was stored, so dropped blank rows disappear. */}
      <SocialsForm key={JSON.stringify(accounts)} accounts={accounts} />
      <PageSettingsLink section={section} />
    </AdminPage>
  );
}
