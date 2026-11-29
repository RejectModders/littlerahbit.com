"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { Lightbox, type LightboxItem } from "./lightbox";

export type MediaItem = {
  id: string;
  width: number;
  height: number;
  altText: string | null;
  caption: string | null;
  description: string | null;
  variants: { thumb: string; sm: string; md: string; lg: string };
};

type Props = {
  media: MediaItem[];
  className?: string;
};

/**
 * A grid that keeps each picture's proportions: two columns, three on wide
 * screens. Click a picture to open the lightbox.
 */
export function GalleryMasonry({ media, className }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const items: LightboxItem[] = media.map((m, i) => ({
    src: m.variants.lg,
    alt: m.altText || m.caption || `Picture ${i + 1}`,
    width: m.width,
    height: m.height,
    caption: m.caption ?? undefined,
    description: m.description ?? undefined,
  }));

  return (
    <>
      <div className={cn("columns-2 gap-3 lg:columns-3", className)}>
        {media.map((m, i) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setActiveIndex(i)}
            className="group bg-secondary shadow-primary/15 mb-3 block w-full cursor-zoom-in break-inside-avoid overflow-hidden rounded-[18px] shadow-lg"
            aria-label={`Open larger: ${items[i]!.alt}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={m.variants.md}
              alt=""
              width={m.width}
              height={m.height}
              loading="lazy"
              className="block h-auto w-full motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
            />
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
