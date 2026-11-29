import { notFound } from "next/navigation";

import { db } from "@/lib/db/client";
import type { ProfileKind } from "@/lib/profile-types";
import { listPublicProfiles } from "@/lib/profiles";
import { cn } from "@/lib/utils";

import { EmptyNote } from "./empty-note";
import { ProfilePhotos } from "./profile-photos";

const COPY = {
  person: {
    title: "friends & boyfriend",
    emptyTitle: "no one here just yet",
    empty: "The favourite people are still being added. Come back soon.",
  },
  pet: {
    title: "pets",
    emptyTitle: "no paw prints just yet",
    empty: "The little ones are still getting ready. Come back soon.",
  },
};

const PILLS = [
  "bg-lilac text-heading",
  "bg-accent text-berry",
  "bg-secondary text-heading",
];
const BOX = "bg-secondary rounded-[22px] p-4";
const BOX_TITLE = "text-[30px] leading-tight font-bold";

const formatDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export async function ProfileList({ kind }: { kind: ProfileKind }) {
  const page = await listPublicProfiles(db, kind);
  if (!page) notFound();
  const { section, list } = page;
  const copy = COPY[kind];

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 pb-12 min-[1000px]:px-6">
      <header className="rise">
        <h1 className="text-[44px] leading-tight font-bold wrap-anywhere min-[720px]:text-6xl">
          {section?.title ?? copy.title}
        </h1>
        {section?.subtitle ? <p>{section.subtitle}</p> : null}
        {section?.description ? <p>{section.description}</p> : null}
      </header>

      {list.length === 0 ? (
        <EmptyNote title={copy.emptyTitle}>{copy.empty}</EmptyNote>
      ) : (
        // No entrance animation here: its transform would trap the picture viewer.
        <ul className="grid grid-cols-1 items-start gap-5 min-[860px]:grid-cols-2">
          {list.map((profile) => (
            <li
              key={profile.id}
              // A card left alone on the last row sits in the middle.
              className="min-w-0 min-[860px]:last:odd:col-span-2 min-[860px]:last:odd:w-[calc(50%-10px)] min-[860px]:last:odd:justify-self-center"
            >
              <article className="bg-card border-orchid flex flex-col gap-3 rounded-[28px] border-2 border-dashed p-4 leading-relaxed wrap-anywhere">
                <ProfilePhotos
                  photos={profile.media.map(({ media }, n) => ({
                    src: media.variants.lg,
                    preview: media.variants.md,
                    thumb: media.variants.thumb,
                    alt:
                      media.altText ??
                      media.caption ??
                      `Picture ${n + 1} of ${profile.name}`,
                    width: media.width,
                    height: media.height,
                    caption: media.caption ?? undefined,
                  }))}
                />
                <h2 className="text-[46px] leading-none font-bold">
                  {profile.name}
                </h2>
                {profile.relation ? (
                  <p className="text-berry font-bold capitalize">
                    {profile.relation}
                  </p>
                ) : null}
                {profile.birthday ? (
                  <p className="text-berry font-bold">
                    Birthday: {formatDay(profile.birthday)}
                  </p>
                ) : null}
                {profile.description ? (
                  <p className="whitespace-pre-wrap">{profile.description}</p>
                ) : null}
                {profile.traits.length > 0 ? (
                  <ul aria-label="Personality" className="flex flex-wrap gap-2">
                    {profile.traits.map((trait, i) => (
                      <li
                        key={i}
                        className={cn(
                          "rounded-full px-3.5 py-2 font-bold",
                          PILLS[i % PILLS.length],
                        )}
                      >
                        {trait}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {profile.dates.length > 0 ? (
                  <section className={BOX}>
                    <h3 className={BOX_TITLE}>special dates</h3>
                    <dl>
                      {profile.dates.map((row, i) => (
                        <div key={i} className="pt-2">
                          <dt className="font-bold">{row.label}</dt>
                          <dd>
                            <time dateTime={row.date}>
                              {formatDay(row.date)}
                            </time>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ) : null}
                {profile.memories.length > 0 ? (
                  <section className={BOX}>
                    <h3 className={BOX_TITLE}>
                      {profile.memories.length === 1
                        ? "favourite memory"
                        : "favourite memories"}
                    </h3>
                    {profile.memories.map((memory, i) => (
                      <p key={i} className="pt-2 whitespace-pre-wrap">
                        {memory}
                      </p>
                    ))}
                  </section>
                ) : null}
                {profile.facts.length > 0 ? (
                  <section className={BOX}>
                    <h3 className={BOX_TITLE}>fun facts</h3>
                    <ul className="list-disc pl-5">
                      {profile.facts.map((fact, i) => (
                        <li key={i} className="pt-2 whitespace-pre-wrap">
                          {fact}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
