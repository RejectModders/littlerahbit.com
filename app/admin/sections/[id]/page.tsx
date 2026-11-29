import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EntryEditor } from "@/components/admin/entry-editor";
import { db } from "@/lib/db/client";
import { entries, sections } from "@/lib/db/schema";
import {
  createEntry,
  deleteEntry,
  saveEntry,
  saveSection,
} from "@/app/_actions/sections";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

const KINDS = [
  { value: "about", label: "about me" },
  { value: "relationship", label: "us" },
  { value: "poems", label: "poems" },
  { value: "interests", label: "interests" },
  { value: "pets", label: "pets" },
  { value: "gallery", label: "gallery" },
  { value: "custom", label: "custom" },
] as const;

// Pages whose contents have their own editor.
const OWN_EDITOR: Record<string, { href: string; label: string }> = {
  diary: { href: "/admin/diary", label: "Write and edit entries in my diary" },
  "about-me": { href: "/admin/about", label: "Edit what is on About Me" },
  socials: { href: "/admin/socials", label: "Edit my social accounts" },
  wishlist: { href: "/admin/wishlist", label: "Edit my wishlist" },
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; deleted?: string; error?: string }>;
};

const fieldClass =
  "border-input bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 w-full rounded-md border px-3 py-2 text-sm";

export default async function SectionEditorPage({
  params,
  searchParams,
}: Props) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const section = await db.query.sections.findFirst({
    where: eq(sections.id, id),
  });
  if (!section) notFound();
  const isDiary = section.kind === "diary";
  const editorKey = isDiary ? "diary" : section.slug;
  const editor = Object.hasOwn(OWN_EDITOR, editorKey)
    ? OWN_EDITOR[editorKey]
    : undefined;

  const sectionEntries = await db
    .select()
    .from(entries)
    .where(eq(entries.sectionId, section.id))
    .orderBy(asc(entries.sortOrder), asc(entries.createdAt));

  return (
    <div className="mx-auto w-full max-w-2xl space-y-12 pt-2">
      {/* ─── Breadcrumb + title ─── */}
      <div>
        <Link
          href="/admin/sections"
          className="text-muted-foreground hover:text-foreground text-xs"
        >
          ← pages
        </Link>
        <h1 className="font-heading mt-2 text-4xl font-semibold tracking-tight">
          {section.title}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">/{section.slug}</p>
      </div>

      {/* ─── Toast banners ─── */}
      {sp.saved ? <p className="text-primary text-sm">saved ✓</p> : null}
      {sp.deleted ? (
        <p className="text-muted-foreground text-sm">entry deleted.</p>
      ) : null}

      {/* ─── Section metadata ─── */}
      <section className="space-y-4">
        <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
          page details
        </h2>
        <form action={saveSection} className="space-y-4">
          <input type="hidden" name="id" value={section.id} />

          <div className="space-y-1.5">
            <Label htmlFor="title">title</Label>
            <Input
              id="title"
              name="title"
              defaultValue={section.title}
              required
              className="font-heading text-lg"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {isDiary ? (
              <input type="hidden" name="kind" value="diary" />
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="kind">kind</Label>
                <select
                  id="kind"
                  name="kind"
                  defaultValue={section.kind}
                  className={fieldClass}
                >
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="sortOrder">order</Label>
              <Input
                id="sortOrder"
                name="sortOrder"
                type="number"
                defaultValue={section.sortOrder}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="subtitle">subtitle</Label>
            <Input
              id="subtitle"
              name="subtitle"
              defaultValue={section.subtitle ?? ""}
              placeholder="a little tagline for this page"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">description</Label>
            <textarea
              id="description"
              name="description"
              rows={3}
              defaultValue={section.description ?? ""}
              className={fieldClass}
            />
          </div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <label className="text-muted-foreground flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="published"
                defaultChecked={section.published}
                className="border-input size-4 rounded"
              />
              published (visible on your public site)
            </label>
            <Button type="submit" size="sm">
              save
            </Button>
          </div>
        </form>
      </section>

      {editor ? (
        <Link
          href={editor.href}
          className="text-primary inline-flex min-h-11 items-center font-bold underline underline-offset-4"
        >
          {editor.label}
        </Link>
      ) : (
        <>
          {/* ─── Entries ─── */}
          <section className="space-y-4">
            <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
              what&apos;s inside
            </h2>

            {sectionEntries.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                nothing here yet. add the first one below.
              </p>
            ) : (
              <ul className="divide-border/40 divide-y">
                {sectionEntries.map((entry) => (
                  <li key={entry.id} id={`entry-${entry.id}`} className="py-4">
                    <EntryEditor
                      entry={entry}
                      sectionId={section.id}
                      onSave={saveEntry}
                      onDelete={deleteEntry}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ─── Add entry ─── */}
          <section className="space-y-4">
            <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
              add something
            </h2>
            <form action={createEntry} className="space-y-3">
              <input type="hidden" name="sectionId" value={section.id} />
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="new-kind">kind</Label>
                  <select
                    id="new-kind"
                    name="kind"
                    defaultValue="paragraph"
                    className={fieldClass}
                  >
                    <option value="paragraph">paragraph</option>
                    <option value="poem">poem</option>
                    <option value="caption">caption</option>
                    <option value="quote">quote</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-title">title (optional)</Label>
                  <Input id="new-title" name="title" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="new-date">date (optional)</Label>
                  <Input id="new-date" name="publishedAt" type="date" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-body">body</Label>
                <textarea
                  id="new-body"
                  name="body"
                  rows={4}
                  className={fieldClass}
                  placeholder="write something soft…"
                />
              </div>
              <Button type="submit" size="sm" variant="secondary">
                add entry
              </Button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}
