"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { Lightbox, type LightboxItem } from "./lightbox";

type MediaItem = {
  id: string;
  filename: string;
  mime: string;
  width: number;
  height: number;
  altText: string | null;
  caption: string | null;
  variants: { thumb: string; sm: string; md: string; lg: string };
};

type Props = {
  media: MediaItem[];
  className?: string;
};

/**
 * A simple, accessible masonry-ish gallery using CSS columns.
 * Click an image to open the lightbox.
 */
export function GalleryMasonry({ media, className }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const items: LightboxItem[] = media.map((m) => ({
    src: m.variants.lg,
    alt: m.altText ?? "",
    width: m.width,
    height: m.height,
    caption: m.caption ?? undefined,
  }));

  return (
    <>
      <div
        className={cn(
          "mt-4 columns-1 gap-3 sm:columns-2 lg:columns-3",
          className,
        )}
      >
        {media.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveIndex(i)}
            className="group focus-visible:ring-ring border-border/60 bg-muted mb-3 block w-full cursor-zoom-in overflow-hidden rounded-xl border focus-visible:ring-2 focus-visible:outline-none"
            aria-label={m.altText ?? m.filename}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={m.variants.md}
              alt={m.altText ?? ""}
              width={m.width}
              height={m.height}
              loading="lazy"
              className="h-auto w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            {m.caption ? (
              <div className="bg-background/85 text-foreground/80 px-3 py-2 text-xs">
                {m.caption}
              </div>
            ) : null}
          </button>
        ))}
      </div>
      <Lightbox
        items={items}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onChange={setActiveIndex}
      />
    </>
  );
}
