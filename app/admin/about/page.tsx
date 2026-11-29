import Link from "next/link";

import { AboutForm } from "@/components/admin/about-form";
import {
  AdminPage,
  PageSettingsLink,
  PageStatus,
  TEXT_LINK,
} from "@/components/admin/page-parts";
import { getAbout } from "@/lib/about";
import { db } from "@/lib/db/client";
import { findPage } from "@/lib/pages";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ saved?: string }> };

export default async function AdminAboutPage({ searchParams }: Props) {
  await requireAdmin();
  const { saved } = await searchParams;
  const [section, about] = await Promise.all([
    findPage(db, "about-me"),
    getAbout(db),
  ]);

  return (
    <AdminPage title="about me">
      <PageStatus
        message={saved ? "about me saved." : undefined}
        section={section}
      />
      <Link href="/about-me" className={TEXT_LINK}>
        see the page
      </Link>
      {/* Starts over from what was stored, so dropped blank rows disappear. */}
      <AboutForm key={JSON.stringify(about)} about={about} />
      <PageSettingsLink section={section} />
    </AdminPage>
  );
}
