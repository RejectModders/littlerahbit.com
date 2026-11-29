import { LogOut } from "lucide-react";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";

import { signOutAction } from "@/app/_actions/auth";
import { Button, buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { entries, sections } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

// Pages with their own tile and editor, so their page records get no second tile.
const BUILT_IN = ["pets", "about-me", "socials", "wishlist"];

const BIG = "min-h-[76px] rounded-3xl text-[19px] font-bold";
const TILE =
  "flex min-h-[84px] items-center justify-center rounded-[20px] p-3 text-center font-bold wrap-anywhere hover:shadow-lg";
// A checkerboard in two columns.
const tone = (i: number) =>
  i % 4 === 0 || i % 4 === 3
    ? "bg-lilac text-heading"
    : "bg-accent text-accent-foreground";

export default async function AdminHomePage() {
  await requireAdmin();
  const [pages, recent] = await Promise.all([
    db.query.sections.findMany({
      where: (s, { ne }) => ne(s.kind, "diary"),
      orderBy: (s, { asc }) => asc(s.sortOrder),
    }),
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
      .limit(3),
  ]);

  const tiles = [
    { href: "/admin/profiles/people", label: "Friends & Boyfriend" },
    { href: "/admin/profiles/pets", label: "Pets" },
    { href: "/admin/wishlist", label: "Wishlist" },
    { href: "/admin/about", label: "About Me" },
    { href: "/admin/socials", label: "Socials" },
    ...pages
      .filter((page) => !BUILT_IN.includes(page.slug))
      .map((page) => ({
        href: `/admin/sections/${page.id}`,
        label: page.title,
      })),
  ];
  // Keeps the two-column grid even.
  if (tiles.length % 2 === 1) {
    tiles.push({ href: "/admin/sections/new", label: "New page" });
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[42px] leading-tight font-bold">hi, lovely</h1>
        <Link href="/" className="inline-flex min-h-11 items-center font-bold">
          View site
        </Link>
      </header>
      <p>What would you like to add?</p>
      <Link href="/admin/photos/new" className={cn(buttonVariants(), BIG)}>
        Add photos
      </Link>
      <Link
        href="/admin/diary/new"
        className={cn(
          buttonVariants(),
          BIG,
          "bg-heading text-background hover:bg-heading/90",
        )}
      >
        Write in my diary
      </Link>

      <nav aria-label="Edit a page">
        <ul className="grid grid-cols-2 gap-3">
          {tiles.map((tile, i) => (
            <li key={tile.href}>
              <Link href={tile.href} className={cn(TILE, "h-full", tone(i))}>
                {tile.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className="bg-card border-border rounded-[20px] border p-4">
        <h2 className="font-sans text-base font-bold">Recently changed</h2>
        {recent.length === 0 ? (
          <p className="pt-2">Nothing yet.</p>
        ) : (
          <ul>
            {recent.map((item) => (
              <li key={item.id}>
                <Link
                  href={
                    item.kind === "diary"
                      ? `/admin/diary/${item.id}`
                      : `/admin/sections/${item.sectionId}#entry-${item.id}`
                  }
                  className="flex min-h-11 items-center wrap-anywhere underline-offset-4 hover:underline"
                >
                  {item.title || "Untitled"}, {item.section}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <nav aria-label="More">
        <ul className="grid grid-cols-2 gap-3">
          {[
            { href: "/admin/photos", label: "My photos" },
            { href: "/admin/diary", label: "My diary entries" },
            { href: "/admin/sections", label: "All pages" },
            { href: "/admin/settings", label: "Settings" },
          ].map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                className={cn(TILE, "bg-card border-border h-full border")}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* The sidebar has this on wider screens. */}
      <form action={signOutAction} className="md:hidden">
        <Button
          type="submit"
          variant="ghost"
          className="h-11 w-full rounded-full font-bold"
        >
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
      </form>
    </div>
  );
}
