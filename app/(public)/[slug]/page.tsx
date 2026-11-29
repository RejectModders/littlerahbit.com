import { notFound } from "next/navigation";

import { DiaryPhotos } from "@/components/site/diary-photos";
import { EmptyNote } from "@/components/site/empty-note";
import { PageFrame } from "@/components/site/page-frame";
import { listPageEntries, publicCustomPage } from "@/lib/custom-pages";
import { db } from "@/lib/db/client";
import { viewerPhoto } from "@/lib/photo-types";
import { formatDay, siteName } from "@/lib/utils";

import type { Metadata } from "next";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await publicCustomPage(db, (await params).slug);
  if (!page) return {};
  return {
    title: page.title,
    description: (
      page.subtitle ||
      page.description ||
      `${page.title}, a page on ${siteName}.`
    ).slice(0, 160),
    alternates: { canonical: `/${page.slug}` },
  };
}

/** A page she made herself. Built-in pages have their own routes. */
export default async function CustomPage({ params }: Props) {
  const page = await publicCustomPage(db, (await params).slug);
  if (!page) notFound();
  const parts = await listPageEntries(db, page);

  return (
    <PageFrame
      title={page.title}
      subtitle={page.subtitle}
      description={page.description}
      narrow
    >
      {parts.length === 0 ? (
        <EmptyNote title="nothing here just yet">
          this page is still being filled in. come back soon.
        </EmptyNote>
      ) : (
        // No entrance animation: its transform would trap the picture viewer.
        <div className="flex flex-col gap-5">
          {parts.map((part) => (
            <article
              key={part.id}
              id={`entry-${part.id}`}
              className="bg-card border-orchid scroll-mt-4 rounded-[28px] border-2 border-dashed p-5 leading-relaxed wrap-anywhere"
            >
              {part.publishedAt ? (
                <p className="text-berry text-sm font-bold">
                  <time dateTime={part.publishedAt.toISOString().slice(0, 10)}>
                    {formatDay(part.publishedAt)}
                  </time>
                </p>
              ) : null}
              {part.title ? (
                <h2 className="text-[34px] leading-tight font-bold">
                  {part.title}
                </h2>
              ) : null}
              {part.body ? (
                <p className="text-lg whitespace-pre-wrap">{part.body}</p>
              ) : null}
              {part.media.length > 0 ? (
                <DiaryPhotos
                  photos={part.media.map(({ media }, n) =>
                    viewerPhoto(media, `picture ${n + 1} on ${page.title}`),
                  )}
                />
              ) : null}
            </article>
          ))}
        </div>
      )}
    </PageFrame>
  );
}
