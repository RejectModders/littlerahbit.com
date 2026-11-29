import { desc, eq } from "drizzle-orm";
import { Eye, ImagePlus, NotebookPen } from "lucide-react";
import Link from "next/link";

import {
  AdminPage,
  CARD,
  LIFT,
  ShownPill,
  TEXT_LINK,
} from "@/components/admin/page-parts";
import { ADMIN_SECTIONS } from "@/components/admin/sections";
import { buttonVariants } from "@/components/ui/button";
import { listCustomPages } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { entries, sections } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Six tiles: three rows of two on phones, two rows of three on wide screens.
// The diary has its own big button above them.
const TILES = [
  ADMIN_SECTIONS.people,
  ADMIN_SECTIONS.pets,
  { ...ADMIN_SECTIONS.photos, label: "game photos" },
  ADMIN_SECTIONS.wishlist,
  ADMIN_SECTIONS.about,
  ADMIN_SECTIONS.socials,
];

const BIG =
  "shadow-primary/25 min-h-24 gap-3 rounded-[28px] text-xl font-bold whitespace-normal shadow-lg [&_svg:not([class*='size-'])]:size-7";
const tone = (i: number) =>
  // A checkerboard in two columns and in three.
  i % 2 === 0 ? "bg-lilac text-heading" : "bg-accent text-accent-foreground";
const ROW =
  "flex min-h-12 items-center justify-between gap-3 py-1 wrap-anywhere underline-offset-4 hover:underline";
const HEADING = "text-[30px] leading-tight font-bold";

export default async function AdminHomePage() {
  await requireAdmin();
  const [pages, recent] = await Promise.all([
    listCustomPages(db),
    db
      .select({
        id: entries.id,
        title: entries.title,
        sectionId: sections.id,
        section: sections.title,
        kind: sections.kind,
      })
      .from(entries)
      .innerJoin(sections, eq(entries.sectionId, sections.id))
      .orderBy(desc(entries.updatedAt))
      .limit(4),
  ]);

  return (
    <AdminPage title="hi, lovely" intro="what would you like to add?">
      <div className="grid grid-cols-1 gap-3 min-[900px]:grid-cols-2">
        <Link href="/admin/photos/new" className={cn(buttonVariants(), BIG)}>
          <ImagePlus aria-hidden="true" />
          add photos
        </Link>
        <Link
          href="/admin/diary/new"
          className={cn(
            buttonVariants(),
            BIG,
            "bg-heading text-background hover:bg-heading/90",
          )}
        >
          <NotebookPen aria-hidden="true" />
          write in my diary
        </Link>
      </div>

      <nav aria-label="edit a page">
        <ul className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-3">
          {TILES.map(({ href, label, icon: Icon }, i) => (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  LIFT,
                  "flex h-full min-h-28 flex-col items-center justify-center gap-2 rounded-[24px] p-3 text-center font-bold",
                  tone(i),
                )}
              >
                <Icon className="size-8" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid grid-cols-1 gap-4 min-[1100px]:grid-cols-2">
        <section className={CARD}>
          <h2 className={HEADING}>pages you made</h2>
          {pages.length === 0 ? (
            <p className="py-2">none yet.</p>
          ) : (
            <ul className="divide-border divide-y">
              {pages.map((page) => (
                <li key={page.id}>
                  <Link href={`/admin/sections/${page.id}`} className={ROW}>
                    {page.title}
                    <ShownPill shown={page.published} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/sections/new" className={TEXT_LINK}>
            make a new page
          </Link>
        </section>

        <section className={CARD}>
          <h2 className={HEADING}>recently changed</h2>
          {recent.length === 0 ? (
            <p className="py-2">nothing yet.</p>
          ) : (
            <ul className="divide-border divide-y">
              {recent.map((item) => (
                <li key={item.id}>
                  <Link
                    href={
                      item.kind === "diary"
                        ? `/admin/diary/${item.id}`
                        : `/admin/sections/${item.sectionId}/${item.id}`
                    }
                    className={ROW}
                  >
                    {item.title || "no heading"}, {item.section}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* The sidebar has this on wider screens. */}
      <Link href="/" className={cn(TEXT_LINK, "self-center md:hidden")}>
        <Eye className="size-5" aria-hidden="true" />
        view my site
      </Link>
    </AdminPage>
  );
}
