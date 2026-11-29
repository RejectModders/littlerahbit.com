"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/app/_actions/auth";

const NAV: { href: string; label: string; exact?: boolean }[] = [
  { href: "/admin", label: "home", exact: true },
  { href: "/admin/diary", label: "diary" },
  { href: "/admin/sections", label: "pages" },
  { href: "/admin/photos", label: "photos" },
  { href: "/admin/profiles/people", label: "people" },
  { href: "/admin/profiles/pets", label: "pets" },
  { href: "/admin/about", label: "about me" },
  { href: "/admin/socials", label: "socials" },
  { href: "/admin/wishlist", label: "wishlist" },
  { href: "/admin/settings", label: "settings" },
];

export function SidebarNav({
  user,
}: {
  user: { email: string; name: string };
}) {
  const pathname = usePathname();
  return (
    <>
      {/* The start page is the menu on phones; other pages link back to it. */}
      {pathname !== "/admin" && pathname !== "/admin/login" ? (
        <header className="flex justify-between px-4 pt-2 font-bold md:hidden">
          <Link href="/admin" className="inline-flex min-h-11 items-center">
            Admin home
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center">
            View site
          </Link>
        </header>
      ) : null}
      <aside className="bg-card/40 border-border/40 hidden w-56 shrink-0 flex-col border-r md:flex">
        <div className="px-6 pt-7 pb-5">
          <Link href="/admin" className="group block">
            <span className="text-primary font-heading text-2xl font-bold tracking-tight whitespace-nowrap transition-opacity group-hover:opacity-80">
              littlerahbit
            </span>
            <p className="text-muted-foreground font-script mt-0.5 text-base">
              your space
            </p>
          </Link>
        </div>

        <Separator className="bg-border/40" />

        <nav className="flex flex-1 flex-col gap-0.5 p-3">
          {NAV.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="flex items-center gap-2">
                  {active ? (
                    <span
                      className="bg-primary size-1.5 rounded-full"
                      aria-hidden
                    />
                  ) : null}
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        <Separator className="bg-border/40" />

        <div className="p-4">
          <p className="text-foreground/85 truncate text-sm">{user.name}</p>
          <p className="text-muted-foreground truncate text-xs">{user.email}</p>
          <form action={signOutAction} className="mt-3">
            <Button
              variant="ghost"
              size="sm"
              type="submit"
              className="text-muted-foreground hover:text-foreground w-full justify-start px-2"
            >
              <LogOut className="size-3.5" />
              sign out
            </Button>
          </form>
        </div>
      </aside>
    </>
  );
}
