import { and, desc, eq } from "drizzle-orm";
import { Feed } from "feed";

import { db } from "@/lib/db/client";
import { entries, sections } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3000";

export async function GET() {
  const poemsSection = await db.query.sections.findFirst({
    where: and(
      eq(sections.kind, "poems"),
      eq(sections.published, true),
    ),
  });

  const recent = poemsSection
    ? await db
        .select()
        .from(entries)
        .where(eq(entries.sectionId, poemsSection.id))
        .orderBy(desc(entries.updatedAt))
        .limit(50)
    : [];

  const feed = new Feed({
    title: `${process.env.NEXT_PUBLIC_SITE_NAME ?? "littlerahbit.com"} — Poems`,
    description: "Newest poems from the poetry page.",
    id: `${siteUrl}/poems`,
    link: `${siteUrl}/poems`,
    language: "en",
    copyright: `© ${new Date().getFullYear()} Amanda`,
    feedLinks: {
      rss2: `${siteUrl}/poems/rss.xml`,
    },
  });

  for (const e of recent) {
    const title = e.title?.trim() || "Untitled poem";
    const url = `${siteUrl}/poems#entry-${e.id}`;
    feed.addItem({
      title,
      id: url,
      link: url,
      content: `<p>${escapeHtml(e.body).replace(/\n/g, "<br/>")}</p>`,
      date: e.updatedAt,
      author: [{ name: "Amanda" }],
    });
  }

  return new Response(feed.rss2(), {
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=300",
    },
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
