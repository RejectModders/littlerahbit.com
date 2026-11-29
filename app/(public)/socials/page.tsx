import { notFound } from "next/navigation";

import { EmptyNote } from "@/components/site/empty-note";
import { EVEN_GRID, EVEN_ITEM, PageFrame } from "@/components/site/page-frame";
import { SocialIcon } from "@/components/site/social-icon";
import { db } from "@/lib/db/client";
import { publicPage } from "@/lib/pages";
import { PLATFORMS, type SocialAccount } from "@/lib/social-types";
import { listSocials } from "@/lib/socials";
import { cn } from "@/lib/utils";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "socials",
  description: "where else to find amanda.",
  alternates: { canonical: "/socials" },
};

export const dynamic = "force-dynamic";

/** The big line and the small line of a card. */
function labels({ platform, name, url }: SocialAccount) {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (platform !== "other") return [PLATFORMS[platform], name || host];
  return name ? [name, host] : [host];
}

export default async function SocialsPage() {
  const page = await publicPage(db, "socials");
  if (!page) notFound();
  const { section } = page;
  // Only web links come back, checked again on this read.
  const accounts = await listSocials(db);

  return (
    <PageFrame
      title={section?.title ?? "socials"}
      subtitle={section?.subtitle ?? "where else to find me."}
      description={section?.description}
    >
      {accounts.length === 0 ? (
        <EmptyNote title="no links just yet">
          the accounts are still being added. come back soon.
        </EmptyNote>
      ) : (
        <ul className={cn(EVEN_GRID, "rise")}>
          {accounts.map((account, i) => {
            const [title, detail] = labels(account);
            return (
              <li key={i} className={EVEN_ITEM}>
                <a
                  href={account.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-card border-border flex h-full min-h-[88px] items-center gap-4 rounded-[24px] border p-4 wrap-anywhere hover:shadow-lg motion-safe:transition-all motion-safe:hover:-translate-y-1"
                >
                  <span className="bg-lilac text-heading grid size-14 shrink-0 place-items-center rounded-full">
                    <SocialIcon platform={account.platform} />
                  </span>
                  <span className="min-w-0">
                    <strong className="font-script text-heading block text-[32px] leading-tight">
                      {title}
                    </strong>
                    {detail ? <span className="block">{detail}</span> : null}
                    <span className="sr-only">(opens in a new tab)</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </PageFrame>
  );
}
