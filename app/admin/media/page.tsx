import { desc } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { media } from "@/lib/db/schema";
import { MediaGrid, UploadDropzone } from "@/components/admin/media-uploader";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  const items = await db
    .select()
    .from(media)
    .orderBy(desc(media.createdAt))
    .limit(200);

  const grid: Parameters<typeof MediaGrid>[0]["items"] = items.map((m) => ({
    id: m.id,
    filename: m.filename,
    mime: m.mime,
    width: m.width,
    height: m.height,
    bytes: m.bytes,
    altText: m.altText,
    caption: m.caption,
    folder: m.folder,
    variants: m.variants as {
      thumb: string;
      sm: string;
      md: string;
      lg: string;
    },
    createdAt: m.createdAt,
  }));

  const folderList = Array.from(
    new Set(items.map((m) => m.folder).filter((f): f is string => !!f)),
  ).sort();

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 pt-2">
      <div className="space-y-2">
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          your photos
        </h1>
        <p className="text-foreground/65 text-sm">
          drop one in, or pick from the library below. saved to{" "}
          <code className="text-foreground/75 bg-muted rounded px-1 py-0.5 text-xs">
            public/uploads/
          </code>{" "}
          as webp in 4 sizes.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
          add a photo
        </h2>
        <UploadDropzone folders={folderList} />
        {folderList.length > 0 ? (
          <p className="text-muted-foreground text-xs">
            {folderList.length} folder{folderList.length === 1 ? "" : "s"} so
            far
          </p>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-foreground/85 text-sm font-medium tracking-wide uppercase">
          the library
        </h2>
        <MediaGrid items={grid} pageSize={24} />
      </section>
    </div>
  );
}
