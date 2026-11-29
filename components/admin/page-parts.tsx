import { ArrowLeft, ChevronRight, Plus, Settings } from "lucide-react";
import Link from "next/link";

import { Blossom, Posy } from "@/components/site/decorations";
import { buttonVariants } from "@/components/ui/button";
import type { Section } from "@/lib/db/schema";
import { cn } from "@/lib/utils";

export const CARD = "bg-card border-border rounded-[24px] border p-4 md:p-5";
/** A card that is one big link. */
export const LIFT =
  "hover:shadow-lg motion-safe:transition-all motion-safe:hover:-translate-y-0.5";
export const TEXT_LINK =
  "text-primary inline-flex min-h-11 items-center gap-2 self-start font-bold underline underline-offset-4";

/** The frame every admin screen shares. */
export function AdminPage({
  title,
  intro,
  back,
  children,
}: {
  title: string;
  intro?: string;
  back?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-4">
      {back ? (
        <Link
          href={back.href}
          className="bg-secondary text-heading hover:bg-accent inline-flex min-h-11 items-center gap-2 self-start rounded-full py-2 pr-4 pl-3 font-bold wrap-anywhere"
        >
          <ArrowLeft className="size-5 shrink-0" aria-hidden="true" />
          back to {back.label}
        </Link>
      ) : null}
      <header className="rise flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[42px] leading-tight font-bold wrap-anywhere md:text-[52px]">
            {title}
          </h1>
          {intro ? <p>{intro}</p> : null}
        </div>
        <Blossom className="drift size-14 shrink-0 md:size-20" />
      </header>
      {children}
    </div>
  );
}

export function AddLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        buttonVariants(),
        "shadow-primary/25 min-h-16 gap-2 rounded-3xl px-6 text-lg font-bold whitespace-normal shadow-lg md:min-w-80 md:self-start",
      )}
    >
      <Plus className="size-6" aria-hidden="true" />
      {children}
    </Link>
  );
}

/**
 * One column, or two where there is room. An odd card left at the end sits in
 * the middle, and a single card fills the line.
 */
export function CardList({ children }: { children: React.ReactNode }) {
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-3 *:min-w-0 @2xl:grid-cols-2 @2xl:*:last:odd:col-span-2 @2xl:*:not-first:last:odd:w-[calc(50%-6px)] @2xl:*:not-first:last:odd:justify-self-center">
        {children}
      </ul>
    </div>
  );
}

/** Something she can open and change. */
export function CardRow({
  href,
  image,
  title,
  children,
}: {
  href: string;
  image?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          CARD,
          LIFT,
          "flex h-full min-h-[104px] items-center gap-3 p-3 md:p-3",
        )}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            loading="lazy"
            className="bg-secondary size-20 shrink-0 rounded-2xl object-cover"
          />
        ) : (
          <span className="from-lilac to-accent grid size-20 shrink-0 place-items-center rounded-2xl bg-linear-135">
            <Posy className="size-10" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col items-start gap-1 wrap-anywhere">
          <strong className="font-script text-heading script-room line-clamp-2 text-[28px] leading-tight">
            {title}
          </strong>
          {children}
        </span>
        <ChevronRight
          className="text-primary size-6 shrink-0"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

export function Pill({
  tone = "mist",
  children,
}: {
  tone?: "mist" | "petal";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-3 py-0.5 text-sm font-bold",
        tone === "mist" ? "bg-secondary text-heading" : "bg-accent text-berry",
      )}
    >
      {children}
    </span>
  );
}

export const ShownPill = ({ shown }: { shown: boolean }) => (
  <Pill tone={shown ? "mist" : "petal"}>
    {shown ? "on your site" : "hidden"}
  </Pill>
);

/** What just happened, and whether visitors can see the page. */
export function PageStatus({
  message,
  section,
}: {
  message?: string;
  section?: Section;
}) {
  return (
    <>
      {message ? (
        <p
          role="status"
          className="bg-secondary border-orchid rounded-2xl border-2 border-dashed p-4 font-bold"
        >
          {message}
        </p>
      ) : null}
      {section && !section.published ? (
        <p className="bg-accent text-accent-foreground rounded-2xl p-4">
          this page is hidden from visitors.
        </p>
      ) : null}
    </>
  );
}

export function PageSettingsLink({
  section,
  children = "change the page title or hide the page",
}: {
  section?: Section;
  children?: React.ReactNode;
}) {
  if (!section) return null;
  return (
    <Link
      href={`/admin/sections/${section.id}`}
      className={cn(
        CARD,
        LIFT,
        "text-heading flex min-h-14 items-center gap-3 font-bold md:self-start",
      )}
    >
      <Settings className="size-5 shrink-0" aria-hidden="true" />
      {children}
    </Link>
  );
}
