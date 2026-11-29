import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

import { getHomeData } from "@/lib/queries";

export const dynamic = "force-dynamic";

const SECTION_CARDS: {
  slug: string;
  title: string;
  subtitle: string;
  emoji: string;
  accent: string;
}[] = [
  {
    slug: "about-me",
    title: "about me",
    subtitle: "who i am, in my own words",
    emoji: "✿",
    accent: "from-primary/15 to-accent/15",
  },
  {
    slug: "us",
    title: "us",
    subtitle: "my favorite story so far",
    emoji: "♡",
    accent: "from-accent/20 to-primary/15",
  },
  {
    slug: "poems",
    title: "poems",
    subtitle: "little pieces of my heart",
    emoji: "✎",
    accent: "from-primary/15 to-accent/20",
  },
  {
    slug: "interests",
    title: "interests",
    subtitle: "things i love to do",
    emoji: "✦",
    accent: "from-accent/15 to-primary/20",
  },
  {
    slug: "pets",
    title: "pets",
    subtitle: "my furry companions",
    emoji: "🐾",
    accent: "from-primary/20 to-accent/15",
  },
  {
    slug: "gallery",
    title: "gallery",
    subtitle: "photos & memories",
    emoji: "✿",
    accent: "from-accent/15 to-primary/20",
  },
];

export default async function HomePage() {
  const { featured, recentPoems } = await getHomeData();

  return (
    <div className="relative">
      {/* ───────────  HERO  ─────────── */}
      <section className="relative overflow-hidden">
        <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center gap-8 px-4 pt-16 pb-24 text-center sm:px-6 sm:pt-24">
          {/* brand wordmark — one word, lowercase, handwritten */}
          <h1 className="font-script text-8xl font-bold tracking-tight sm:text-[10rem]">
            <span className="text-gradient-brand">littlerahbit</span>
          </h1>

          <p className="text-foreground/75 max-w-2xl text-lg leading-relaxed sm:text-xl">
            poems from my heart, photos from my camera roll, and a few little
            friends along the way.
          </p>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <Button
              render={<Link href="/gallery" />}
              size="lg"
              className="bg-gradient-brand text-primary-foreground border-0 shadow-md transition-transform hover:scale-105"
            >
              see the gallery
              <ArrowRight className="size-4" />
            </Button>
            <Button render={<Link href="/poems" />} size="lg" variant="outline">
              read a poem
            </Button>
            <Button
              render={<Link href="/about-me" />}
              size="lg"
              variant="ghost"
            >
              about me
            </Button>
          </div>
        </div>
      </section>

      {/* ───────────  WANDER AROUND (sections)  ─────────── */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-8 pb-12 sm:px-6">
        <div className="mb-8">
          <h2 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            wander around
          </h2>
          <p className="text-foreground/65 mt-2 text-base">
            pick a flower from the garden.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SECTION_CARDS.map((card, i) => (
            <Link
              key={card.slug}
              href={`/${card.slug}`}
              className="group focus-visible:ring-ring reveal border-border/60 bg-card hover:border-primary/40 relative block overflow-hidden rounded-2xl border p-6 transition-all hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:outline-none"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div
                className={`absolute inset-0 -z-0 bg-gradient-to-br ${card.accent} opacity-0 transition-opacity group-hover:opacity-100`}
              />
              <div
                aria-hidden="true"
                className="bg-gradient-brand absolute inset-x-0 top-0 h-1 rounded-t-2xl opacity-0 transition-opacity group-hover:opacity-100"
              />
              <span aria-hidden="true" className="text-primary text-3xl">
                {card.emoji}
              </span>
              <h3 className="font-heading mt-3 text-2xl font-semibold tracking-tight">
                {card.title}
              </h3>
              <p className="text-foreground/65 mt-1 text-sm">{card.subtitle}</p>
              <div className="text-foreground/40 mt-4 flex items-center gap-1 text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100">
                explore <ArrowRight className="size-3" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ───────────  LATEST PHOTOS  ─────────── */}
      {featured.length > 0 ? (
        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
                latest from the gallery
              </h2>
              <p className="text-foreground/65 mt-2 text-base">
                the newest little snapshots.
              </p>
            </div>
            <Button
              render={<Link href="/gallery" />}
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex"
            >
              see all <ArrowRight className="size-3" />
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {featured.map((m, i) => (
              <Link
                key={m.id}
                href="/gallery"
                className="group focus-visible:ring-ring reveal border-border/60 bg-muted relative aspect-square overflow-hidden rounded-2xl border focus-visible:ring-2 focus-visible:outline-none"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.variants.sm}
                  alt={m.altText ?? ""}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  loading="lazy"
                />
                {m.caption ? (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {m.caption}
                  </div>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* ───────────  RECENT POEMS  ─────────── */}
      {recentPoems.length > 0 ? (
        <section className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6">
          <div className="mb-8">
            <h2 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
              recent poems
            </h2>
            <p className="text-foreground/65 mt-2 text-base">
              fresh from the page.
            </p>
          </div>
          <div className="flex flex-col gap-6">
            {recentPoems.map((p, i) => (
              <Link
                key={p.id}
                href={`/poems#entry-${p.id}`}
                className="reveal group block"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <Card className="border-border/60 bg-card/70 group-hover:border-primary/40 transition-all group-hover:-translate-y-0.5 group-hover:shadow-md">
                  <CardContent className="p-6">
                    {p.title ? (
                      <h3 className="font-heading text-2xl font-semibold tracking-tight">
                        {p.title}
                      </h3>
                    ) : null}
                    <p className="text-foreground/80 mt-2 text-lg leading-relaxed whitespace-pre-wrap">
                      {p.body.slice(0, 240)}
                      {p.body.length > 240 ? "…" : ""}
                    </p>
                    <p className="text-foreground/50 mt-4 text-xs">
                      read more <ArrowRight className="inline size-3" />
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* ───────────  FOOTER NOTE  ─────────── */}
      <section className="mx-auto w-full max-w-3xl px-4 py-16 text-center sm:px-6">
        <p className="text-foreground/70 text-lg italic">
          thanks for stopping by. come back soon ♡
        </p>
      </section>
    </div>
  );
}
