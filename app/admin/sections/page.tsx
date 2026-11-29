import Link from "next/link";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { entries, sections } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

const KIND_LABEL: Record<string, string> = {
  about: "about",
  relationship: "us",
  poems: "poems",
  interests: "interests",
  pets: "pets",
  gallery: "gallery",
  custom: "page",
};

function timeAgo(d: Date | null) {
  if (!d) return "";
  const ms = Date.now() - new Date(d).getTime();
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d_ = Math.floor(hr / 24);
  if (d_ < 7) return `${d_}d ago`;
  return new Date(d).toLocaleDateString();
}

export default async function AdminSectionsPage() {
  const list = await db
    .select({
      id: sections.id,
      title: sections.title,
      slug: sections.slug,
      kind: sections.kind,
      subtitle: sections.subtitle,
      description: sections.description,
      published: sections.published,
      updatedAt: sections.updatedAt,
      entryCount: sql<number>`(
        SELECT count(*)::int FROM ${entries} WHERE ${entries.sectionId} = ${sections.id}
      )`.as("entry_count"),
    })
    .from(sections)
    .orderBy(sections.sortOrder, desc(sections.createdAt));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-10 pt-2">
      {/* ─── Header ─── */}
      <header className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-heading text-4xl font-semibold tracking-tight">
            your pages
          </h1>
          <p className="text-foreground/65 text-sm">
            each one is a little corner of your site.
          </p>
        </div>
        <Button
          render={<Link href="/admin/sections/new" />}
          className="bg-gradient-brand text-primary-foreground border-0"
        >
          <Plus className="size-4" />
          new page
        </Button>
      </header>

      {/* ─── List ─── */}
      {list.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          no pages yet. start with{" "}
          <Link
            href="/admin/sections/new"
            className="text-primary hover:underline"
          >
            a new page
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-border/40 divide-y">
          {list.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/sections/${s.id}`}
                className="group block py-4 transition-opacity hover:opacity-70"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-heading text-xl font-medium">{s.title}</p>
                  <span className="text-muted-foreground shrink-0 text-xs">
                    {timeAgo(s.updatedAt)}
                  </span>
                </div>
                {s.subtitle ? (
                  <p className="text-foreground/75 mt-0.5 text-sm">
                    {s.subtitle}
                  </p>
                ) : null}
                <p className="text-muted-foreground mt-1 text-xs">
                  <span className="lowercase">
                    {KIND_LABEL[s.kind] ?? s.kind}
                  </span>
                  <span className="mx-1.5 opacity-50">·</span>
                  <span>/{s.slug}</span>
                  {s.entryCount > 0 ? (
                    <>
                      <span className="mx-1.5 opacity-50">·</span>
                      <span>
                        {s.entryCount}{" "}
                        {s.entryCount === 1 ? "entry" : "entries"}
                      </span>
                    </>
                  ) : null}
                  {!s.published ? (
                    <>
                      <span className="mx-1.5 opacity-50">·</span>
                      <span className="text-amber-600 dark:text-amber-400">
                        draft
                      </span>
                    </>
                  ) : null}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
