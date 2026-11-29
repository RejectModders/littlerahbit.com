import { notFound } from "next/navigation";

import { EmptyNote } from "@/components/site/empty-note";
import { EVEN_GRID, EVEN_ITEM, PageFrame } from "@/components/site/page-frame";
import { getAbout } from "@/lib/about";
import { ABOUT_LISTS } from "@/lib/about-types";
import { db } from "@/lib/db/client";
import { publicPage } from "@/lib/pages";
import { cn } from "@/lib/utils";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "about me",
  description: "amanda's hobbies, favourite games, music and random facts.",
  alternates: { canonical: "/about-me" },
};

export const dynamic = "force-dynamic";

const TONES = ["bg-secondary", "bg-accent", "bg-card"];

export default async function AboutMePage() {
  const page = await publicPage(db, "about-me");
  if (!page) notFound();
  const { section } = page;
  const about = await getAbout(db);
  const lists = ABOUT_LISTS.filter(({ key }) => about[key].length > 0);

  return (
    <PageFrame
      title={section?.title ?? "about me"}
      subtitle={section?.subtitle}
    >
      {about.intro ? (
        <p className="rise bg-card border-orchid rounded-[28px] border-2 border-dashed p-5 text-lg leading-relaxed wrap-anywhere whitespace-pre-wrap">
          {about.intro}
        </p>
      ) : null}
      {lists.length > 0 ? (
        <ul className={EVEN_GRID}>
          {lists.map(({ key, title }, i) => (
            <li key={key} className={EVEN_ITEM}>
              <section
                className={cn(
                  "border-border h-full rounded-[24px] border p-5 leading-relaxed wrap-anywhere",
                  TONES[i % TONES.length],
                )}
              >
                <h2 className="text-[34px] leading-tight font-bold">{title}</h2>
                <ul className="list-disc pl-5">
                  {about[key].map((item, n) => (
                    <li key={n} className="pt-2 whitespace-pre-wrap">
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            </li>
          ))}
        </ul>
      ) : null}
      {!about.intro && lists.length === 0 ? (
        <EmptyNote title="still writing this one">
          the introduction is on its way. come back soon.
        </EmptyNote>
      ) : null}
    </PageFrame>
  );
}
