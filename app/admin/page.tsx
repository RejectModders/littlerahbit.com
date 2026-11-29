import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";

import { db } from "@/lib/db/client";

export const dynamic = "force-dynamic";

function timeAgo(d: Date | null) {
  if (!d) return "—";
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

export default async function AdminDashboard() {
  const [recent, recentMedia] = await Promise.all([
    db.query.sections.findMany({
      orderBy: (s, { desc }) => desc(s.updatedAt),
      limit: 6,
    }),
    db.query.media.findMany({
      orderBy: (m, { desc }) => desc(m.createdAt),
      limit: 4,
    }),
  ]);

  const firstName = "amanda";

  return (
    <div className="mx-auto w-full max-w-2xl space-y-12 pt-2">
      {/* ─── Greeting ─── */}
      <header className="space-y-2">
        <p className="text-primary font-script text-2xl">hi {firstName} ♡</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          your little space
        </h1>
        <p className="text-foreground/65 text-sm">
          the things you&apos;re keeping here.
        </p>
      </header>

      {/* ─── What you've been working on ─── */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
            recent
          </h2>
          <Link
            href="/admin/sections"
            className="text-muted-foreground hover:text-foreground text-xs"
          >
            all pages →
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            nothing here yet.{" "}
            <Link
              href="/admin/sections/new"
              className="text-primary hover:underline"
            >
              add your first page
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-border/40 divide-y">
            {recent.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/admin/sections/${s.id}`}
                  className="group flex items-baseline justify-between gap-3 py-3 transition-opacity hover:opacity-70"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-heading truncate text-base font-medium">
                      {s.title}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      <span className="lowercase">{s.kind}</span>
                      <span className="mx-1.5 opacity-50">·</span>
                      <span>/{s.slug}</span>
                    </p>
                  </div>
                  <span className="text-muted-foreground shrink-0 text-xs">
                    {timeAgo(s.updatedAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ─── What would you like to do? ─── */}
      <section className="space-y-4">
        <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
          add something
        </h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <ActionLink
            href="/admin/sections/new"
            label="a new page"
            sub="another little corner of your site"
          />
          <ActionLink
            href="/admin/media"
            label="a photo"
            sub="drop one in the library"
          />
          <ActionLink
            href="/admin/settings"
            label="tweak settings"
            sub="password, theme, things like that"
          />
          <ActionLink
            href="/"
            label="peek the public site"
            sub="opens in a new tab"
            external
          />
        </div>
      </section>

      {/* ─── Last few photos (only if any) ─── */}
      {recentMedia.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
              fresh photos
            </h2>
            <Link
              href="/admin/media"
              className="text-muted-foreground hover:text-foreground text-xs"
            >
              full library →
            </Link>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {recentMedia.map((m) => (
              <Link
                key={m.id}
                href="/admin/media"
                className="bg-muted aspect-square overflow-hidden rounded-lg"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.variants.thumb}
                  alt={m.altText ?? ""}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function ActionLink({
  href,
  label,
  sub,
  external,
}: {
  href: string;
  label: string;
  sub: string;
  external?: boolean;
}) {
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="border-border/40 hover:border-primary/30 hover:bg-accent/30 group block rounded-lg border px-4 py-3 transition-colors"
    >
      <p className="font-heading text-base font-medium">
        {label}
        {external ? (
          <ArrowUpRight className="text-muted-foreground group-hover:text-foreground ml-1 inline size-3.5" />
        ) : (
          <Plus className="text-muted-foreground group-hover:text-foreground ml-1 inline size-3.5" />
        )}
      </p>
      <p className="text-muted-foreground text-xs">{sub}</p>
    </Link>
  );
}
