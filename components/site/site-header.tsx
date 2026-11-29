"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/site/theme-toggle";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/about-me", label: "About me" },
  { href: "/us", label: "Us" },
  { href: "/poems", label: "Poems" },
  { href: "/interests", label: "Interests" },
  { href: "/pets", label: "Pets" },
  { href: "/gallery", label: "Gallery" },
] as const;

export function SiteHeader({ isAdmin = false }: { isAdmin?: boolean } = {}) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full transition-all duration-300",
        scrolled
          ? "bg-background/80 border-b border-border/60 backdrop-blur-lg shadow-sm"
          : "bg-background/0 border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="group"
          aria-label="littlerahbit — home"
        >
          <span className="text-primary font-heading whitespace-nowrap text-2xl font-bold tracking-tight">
            littlerahbit
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV.slice(1).map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-foreground/70 hover:bg-muted hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          {isAdmin ? (
            <Link
              href="/admin"
              className="text-muted-foreground hover:text-foreground hidden items-center gap-1.5 rounded-full bg-accent/40 px-3 py-1.5 text-xs font-medium transition-colors md:inline-flex"
            >
              <span className="bg-primary size-1.5 rounded-full" aria-hidden />
              admin
            </Link>
          ) : null}
          <ThemeToggle />
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Open menu"
                  className="md:hidden"
                />
              }
            >
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle className="font-heading text-2xl text-gradient-brand">
                  littlerahbit
                </SheetTitle>
              </SheetHeader>
              <Separator className="my-4" />
              <nav aria-label="Mobile" className="flex flex-col gap-1">
                {NAV.map((item) => {
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "rounded-lg px-3 py-2 text-base font-medium transition-colors",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-foreground/80 hover:bg-muted",
                      )}
                    >
                      {item.label}
                    </Link>
                  );
                })}
                {isAdmin ? (
                  <Link
                    href="/admin"
                    className="text-primary mt-2 flex items-center gap-1.5 rounded-lg bg-accent/40 px-3 py-2 text-base font-medium"
                  >
                    <span className="bg-primary size-1.5 rounded-full" aria-hidden />
                    admin
                  </Link>
                ) : null}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
