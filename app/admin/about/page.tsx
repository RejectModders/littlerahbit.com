import Link from "next/link";

import { AboutForm } from "@/components/admin/about-form";
import { PageSettingsLink, PageStatus } from "@/components/admin/page-parts";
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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <h1 className="text-[42px] leading-tight font-bold">about me</h1>
      <PageStatus
        message={saved ? "About Me saved." : undefined}
        section={section}
      />
      <Link
        href="/about-me"
        className="inline-flex min-h-11 items-center self-start font-bold underline underline-offset-4"
      >
        See the page
      </Link>
      {/* Starts over from what was stored, so dropped blank rows disappear. */}
      <AboutForm key={JSON.stringify(about)} about={about} />
      <PageSettingsLink section={section} />
    </div>
  );
}
