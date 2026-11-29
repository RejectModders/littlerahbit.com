"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound } from "lucide-react";

import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/site/theme-toggle";

// Eight entries: the phone menu is an even 4 and 4. With pages hidden it goes to
// three across where that is more even, and a short last row sits in the middle.
const NAV = [
  {
    href: "/",
    label: "home",
    short: "home",
    icon: "M3 11l9-8 9 8M5 10v10h14V10",
  },
  {
    href: "/gallery",
    label: "game photos",
    short: "photos",
    icon: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4",
  },
  {
    href: "/diary",
    label: "diary / logs",
    short: "diary",
    icon: "M6 3h13v18H6zM9 3v18M12 8h4M12 12h4",
  },
  {
    href: "/people",
    label: "friends & boyfriend",
    short: "people",
    icon: "M12 20s-8-4.9-8-11a4.3 4.3 0 018-2.2A4.3 4.3 0 0120 9c0 6.1-8 11-8 11z",
  },
  {
    href: "/pets",
    label: "pets",
    short: "pets",
    icon: "M12 12c3 0 5 3 5 5.5 0 3-3.5 1.5-5 1.5s-5 1.5-5-1.5c0-2.5 2-5.5 5-5.5zM4 9.5a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0M8 5.5a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0M13 5.5a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0M17 9.5a1.5 1.5 0 103 0 1.5 1.5 0 10-3 0",
  },
  {
    href: "/about-me",
    label: "about me",
    short: "about",
    icon: "M12 3c.8 5 4 8.2 9 9-5 .8-8.2 4-9 9-.8-5-4-8.2-9-9 5-.8 8.2-4 9-9z",
  },
  {
    href: "/socials",
    label: "socials",
    short: "socials",
    icon: "M4 5h16v11H9l-5 4z",
  },
  {
    href: "/wishlist",
    label: "wishlist",
    short: "wishlist",
    icon: "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 3 9.5 3S12 7 12 7s0-4 2.5-4S15 7 12 7",
  },
] as const;

export function SiteHeader({
  isAdmin = false,
  hidden = [],
}: {
  isAdmin?: boolean;
  hidden?: string[];
}) {
  const pathname = usePathname();
  const shown = NAV.filter((item) => !hidden.includes(item.href));
  const threes = shown.length === 5 || shown.length === 6;

  return (
    <header className="mx-auto flex w-full max-w-[1120px] flex-col gap-3.5 px-4 py-4 min-[1000px]:px-6 min-[1000px]:pt-5">
      <div className="relative flex items-center justify-between gap-2 min-[1000px]:justify-center">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2 rounded-full"
        >
          <RabbitMark />
          <span className="font-script text-heading text-[32px] font-bold whitespace-nowrap sm:text-[40px]">
            littlerahbit
          </span>
        </Link>

        <div className="flex items-center gap-1 min-[1000px]:absolute min-[1000px]:right-0">
          {isAdmin ? (
            <Link
              href="/admin"
              aria-label="admin"
              className="bg-accent text-accent-foreground flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full text-sm font-bold sm:px-4"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">admin</span>
            </Link>
          ) : null}
          <ThemeToggle />
        </div>
      </div>

      <nav aria-label="sections">
        <ul className="flex flex-wrap justify-center gap-2 min-[1000px]:gap-1.5">
          {shown.map((item) => {
            const active = pathname === item.href;
            return (
              <li
                key={item.href}
                className={cn(
                  threes
                    ? "w-[calc((100%-1rem)/3)]"
                    : "w-[calc((100%-1.5rem)/4)]",
                  "min-[1000px]:w-auto",
                )}
              >
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-[58px] flex-col items-center justify-center gap-[3px] rounded-[18px] text-[13px] font-bold transition-colors min-[1000px]:min-h-11 min-[1000px]:rounded-full min-[1000px]:text-base min-[1000px]:whitespace-nowrap",
                    active
                      ? "bg-primary text-primary-foreground min-[1000px]:px-4"
                      : "bg-secondary text-heading hover:bg-accent min-[1000px]:text-foreground min-[1000px]:hover:bg-secondary min-[1000px]:bg-transparent min-[1000px]:px-3 min-[1000px]:font-medium",
                  )}
                >
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="size-[22px] min-[1000px]:hidden"
                  >
                    <path d={item.icon} />
                  </svg>
                  <span className="min-[1000px]:hidden">{item.short}</span>
                  <span className="hidden min-[1000px]:inline">
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </header>
  );
}

export function RabbitMark() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="size-8 sm:size-10">
      <g fill="#B39DDB">
        <ellipse cx="15" cy="11" rx="4" ry="10" transform="rotate(-10 15 11)" />
        <ellipse cx="25" cy="11" rx="4" ry="10" transform="rotate(10 25 11)" />
        <circle cx="20" cy="26" r="11" />
      </g>
      <g fill="#4A3270">
        <circle cx="16" cy="25" r="1.6" />
        <circle cx="24" cy="25" r="1.6" />
      </g>
      <circle cx="20" cy="29" r="1.5" fill="#F5B8D0" />
    </svg>
  );
}
