"use client";

import { Eye, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { signOutAction } from "@/app/_actions/auth";
import { ADMIN_SECTIONS } from "@/components/admin/sections";
import { RabbitMark } from "@/components/site/site-header";
import { ThemeToggle } from "@/components/site/theme-toggle";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const SECTIONS = Object.values(ADMIN_SECTIONS);
// The three she reaches for most. The rest are one tap further, in the menu.
const TABS = [ADMIN_SECTIONS.home, ADMIN_SECTIONS.photos, ADMIN_SECTIONS.diary];

const TAB =
  "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-2xl text-[13px] font-bold";
const TILE =
  "flex min-h-[76px] w-full flex-col items-center justify-center gap-1 rounded-[20px] p-2 text-center font-bold leading-tight";
const ROW =
  "flex min-h-12 w-full items-center gap-3 rounded-full px-4 font-bold transition-colors";
const ON = "bg-primary text-primary-foreground";

export function AdminNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // The layout stays mounted when a password change sends her to sign in.
  if (pathname === "/admin/login") return null;

  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname.startsWith(href);
  const inMenu = !TABS.some((tab) => isActive(tab.href));
  const brand = (
    <Link href="/admin" className="flex min-h-11 items-center gap-2">
      <RabbitMark />
      <span className="font-script text-heading text-[32px] font-bold whitespace-nowrap">
        littlerahbit
      </span>
    </Link>
  );

  return (
    <>
      <header className="flex items-center justify-between gap-2 px-4 pt-3 md:hidden">
        {brand}
        <ThemeToggle />
      </header>

      <aside className="bg-secondary border-orchid sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-3 overflow-y-auto border-r-2 border-dashed p-4 md:flex">
        <div className="flex items-center justify-between">
          {brand}
          <ThemeToggle />
        </div>
        <nav aria-label="admin" className="flex-1">
          <ul className="flex flex-col gap-1">
            {SECTIONS.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={cn(ROW, isActive(href) ? ON : "hover:bg-card")}
                >
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex flex-col gap-1">
          <Link href="/" className={cn(ROW, "bg-card border-border border")}>
            <Eye className="size-5" aria-hidden="true" />
            view my site
          </Link>
          <form action={signOutAction}>
            <button type="submit" className={cn(ROW, "hover:bg-card")}>
              <LogOut className="size-5" aria-hidden="true" />
              sign out
            </button>
          </form>
        </div>
      </aside>

      <nav
        aria-label="admin"
        className="bg-card border-orchid fixed inset-x-0 bottom-0 z-40 border-t-2 border-dashed px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {TABS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn(TAB, isActive(href) ? ON : "text-heading")}
              >
                <Icon className="size-[22px]" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
          <li>
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger className={cn(TAB, inMenu ? ON : "text-heading")}>
                <Menu className="size-[22px]" aria-hidden="true" />
                menu
              </SheetTrigger>
              <SheetContent
                side="bottom"
                showCloseButton={false}
                className="border-orchid max-h-[90dvh] overflow-y-auto rounded-t-[28px] border-t-2 border-dashed p-4 text-base motion-reduce:transition-none"
              >
                <div className="flex items-center justify-between">
                  <SheetTitle className="text-heading text-[34px] font-bold">
                    where to?
                  </SheetTitle>
                  <SheetClose
                    aria-label="close the menu"
                    className="bg-secondary text-heading grid size-12 place-items-center rounded-full"
                  >
                    <X aria-hidden="true" />
                  </SheetClose>
                </div>
                <ul className="mx-auto grid w-full max-w-md grid-cols-2 gap-2.5">
                  {SECTIONS.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={() => setOpen(false)}
                        aria-current={isActive(href) ? "page" : undefined}
                        className={cn(
                          TILE,
                          "h-full",
                          isActive(href) ? ON : "bg-secondary text-heading",
                        )}
                      >
                        <Icon className="size-6" aria-hidden="true" />
                        {label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      href="/"
                      className={cn(
                        TILE,
                        "bg-accent text-accent-foreground h-full",
                      )}
                    >
                      <Eye className="size-6" aria-hidden="true" />
                      view my site
                    </Link>
                  </li>
                  <li>
                    <form action={signOutAction} className="h-full">
                      <button
                        type="submit"
                        className={cn(
                          TILE,
                          "bg-accent text-accent-foreground h-full",
                        )}
                      >
                        <LogOut className="size-6" aria-hidden="true" />
                        sign out
                      </button>
                    </form>
                  </li>
                </ul>
              </SheetContent>
            </Sheet>
          </li>
        </ul>
      </nav>
    </>
  );
}
