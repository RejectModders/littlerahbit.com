import Link from "next/link";

import { Blossom, Posy, Sparkle } from "@/components/site/decorations";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/lib/db/client";
import { formatDiaryDate } from "@/lib/diary";
import { hiddenPaths } from "@/lib/pages";
import { getHomeData } from "@/lib/queries";
import { cn, siteName, siteUrl } from "@/lib/utils";

import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Tells search engines the site's name.
const WEBSITE = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteName,
  url: `${siteUrl}/`,
}).replace(/</g, "\\u003c");

const MIST = "bg-secondary border-border";
const PETAL = "bg-accent border-rose";
const PAPER = "bg-card border-border";

// Six cards: 3 and 3 on wide screens, 2, 2, 2 on phones. With pages hidden, a
// short last row sits in the middle, and four go two by two.
const WANDER = [
  {
    href: "/people",
    title: "friends & boyfriend",
    text: "the people i love and our favourite memories.",
    tone: MIST,
  },
  {
    href: "/pets",
    title: "pets",
    text: "very small, very spoiled, very much in charge.",
    tone: PETAL,
  },
  {
    href: "/about-me",
    title: "about me",
    text: "hobbies, favourite games, music and random facts.",
    tone: PAPER,
  },
  {
    href: "/socials",
    title: "socials",
    text: "where else to find me.",
    tone: PAPER,
  },
  {
    href: "/wishlist",
    title: "wishlist",
    text: "things i am dreaming about.",
    tone: MIST,
  },
  {
    href: "/gallery",
    title: "game photos",
    text: "screenshots sorted into little albums.",
    tone: PETAL,
  },
];

const LIFT =
  "motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:-translate-y-1";
const POLAROID =
  "bg-card shadow-primary/15 h-full rounded-2xl px-3 pt-3 pb-4 shadow-lg";
const HEADING = "text-[44px] leading-tight font-bold";

export default async function HomePage() {
  const [{ featured, latestEntry: entry }, hidden] = await Promise.all([
    getHomeData(),
    hiddenPaths(db).catch((): string[] => []),
  ]);
  const wander = WANDER.filter((card) => !hidden.includes(card.href));
  const pairs = wander.length === 2 || wander.length === 4;

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-9 px-4 pb-10 min-[720px]:gap-14 min-[720px]:px-6 min-[720px]:pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: WEBSITE }}
      />
      <section className="rise border-orchid from-lilac via-secondary to-accent relative flex flex-col items-center gap-5 rounded-[28px] border-2 border-dashed bg-linear-135 px-[18px] pt-[76px] pb-7 text-center min-[720px]:rounded-[40px] min-[720px]:px-6 min-[720px]:py-[72px]">
        <Blossom className="drift absolute top-2.5 left-3 size-[62px] min-[720px]:top-5 min-[720px]:left-6 min-[720px]:size-[120px]" />
        <Posy className="drift absolute top-4 right-3.5 size-12 min-[720px]:top-auto min-[720px]:right-8 min-[720px]:bottom-6 min-[720px]:size-[90px]" />
        <Sparkle />
        <h1 className="text-[52px] leading-none font-bold min-[720px]:text-[80px]">
          welcome to my little corner
        </h1>
        <p className="max-w-[34rem] text-[17px] leading-relaxed min-[720px]:text-[19px]">
          a small, soft place for my photos, my diary, my people and my pets.
        </p>
        <div className="flex flex-col justify-center gap-3 self-stretch min-[720px]:flex-row min-[720px]:self-center">
          {hidden.includes("/diary") ? null : (
            <Link
              href="/diary"
              className={cn(
                buttonVariants(),
                "shadow-primary/25 h-12 rounded-full px-[26px] text-base font-bold shadow-lg",
              )}
            >
              read my diary
            </Link>
          )}
          {hidden.includes("/gallery") ? null : (
            <Link
              href="/gallery"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-orchid bg-card text-heading dark:border-orchid dark:bg-card h-12 rounded-full border-2 px-[26px] text-base font-bold",
              )}
            >
              see my photos
            </Link>
          )}
        </div>
      </section>

      <section className="rise flex flex-col gap-5 [animation-delay:120ms]">
        <h2 className={HEADING}>newest memories</h2>
        {/* Always three slots, so the grid stays even while there is little to show. */}
        <div className="grid grid-cols-2 gap-3.5 min-[720px]:grid-cols-3 min-[720px]:gap-6">
          {[0, 1].map((slot) => {
            const photo = featured[slot];
            const tilt = slot === 0 ? "-rotate-2" : "rotate-[1.5deg]";
            return photo ? (
              <Link
                key={photo.id}
                href="/gallery"
                className={cn(
                  "rounded-2xl",
                  tilt,
                  LIFT,
                  "motion-safe:hover:rotate-0",
                )}
              >
                <figure className={POLAROID}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.variants.sm}
                    // The caption below is read out, so it is not repeated here.
                    alt={photo.altText ?? (photo.caption ? "" : "a new photo")}
                    loading="lazy"
                    className="h-[200px] w-full rounded-[10px] object-cover"
                  />
                  {photo.caption ? (
                    <figcaption className="font-script script-room line-clamp-2 pt-2 text-center text-[26px] leading-tight break-words">
                      {photo.caption}
                    </figcaption>
                  ) : null}
                </figure>
              </Link>
            ) : (
              <div key={slot} className={cn(POLAROID, tilt)}>
                <div className="from-border to-accent grid h-[200px] place-items-center rounded-[10px] bg-linear-160">
                  <Sparkle />
                </div>
                <p className="font-script pt-2 text-center text-[26px] leading-tight">
                  a photo is coming soon
                </p>
              </div>
            );
          })}
          <article className="bg-ruled border-rose shadow-primary/15 col-span-2 rounded-2xl border-l-[3px] border-double px-6 py-8 leading-8 break-words shadow-lg min-[720px]:col-span-1">
            {entry?.publishedAt ? (
              <>
                <p className="text-berry text-sm leading-8 font-bold">
                  <time dateTime={entry.publishedAt.toISOString().slice(0, 10)}>
                    {formatDiaryDate(entry.publishedAt)}
                  </time>
                </p>
                {entry.title ? (
                  <h3 className="text-[34px] leading-8 font-bold">
                    {entry.title}
                  </h3>
                ) : null}
                <p className="line-clamp-4 whitespace-pre-line">{entry.body}</p>
                <Link
                  href={`/diary#entry-${entry.id}`}
                  className="text-primary inline-flex min-h-11 items-center font-bold underline underline-offset-4"
                >
                  keep reading
                </Link>
              </>
            ) : (
              <>
                <h3 className="text-[34px] leading-8 font-bold">
                  a fresh page
                </h3>
                <p>nothing is written here yet. come back soon.</p>
              </>
            )}
          </article>
        </div>
      </section>

      <section className="rise flex flex-col gap-5 [animation-delay:240ms]">
        <h2 className={HEADING}>wander around</h2>
        <ul className="flex flex-wrap justify-center gap-3 min-[720px]:gap-4">
          {wander.map((card) => (
            <li
              key={card.href}
              className={cn(
                "w-[calc(50%-6px)]",
                pairs
                  ? "min-[720px]:w-[calc(50%-8px)]"
                  : "min-[720px]:w-[calc((100%-2rem)/3)]",
              )}
            >
              <Link
                href={card.href}
                className={cn(
                  "block h-full rounded-3xl border p-4 text-sm leading-normal hover:shadow-lg min-[720px]:p-6 min-[720px]:text-base",
                  card.tone,
                  LIFT,
                )}
              >
                <strong className="font-script text-heading mb-1.5 block text-[26px] leading-none font-bold min-[720px]:text-[32px]">
                  {card.title}
                </strong>
                {card.text}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
