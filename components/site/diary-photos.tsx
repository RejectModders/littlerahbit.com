"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { Lightbox, type LightboxItem } from "./lightbox";

type Photo = LightboxItem & { preview: string };

export function DiaryPhotos({ photos }: { photos: Photo[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  return (
    <>
      <div className="mt-8 flex flex-col items-center gap-8">
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            type="button"
            onClick={() => setActiveIndex(i)}
            aria-label={`open larger: ${photo.alt}`}
            // Caps the height at 32rem and holds the space while loading.
            style={{ maxWidth: `${(32 * photo.width) / photo.height}rem` }}
            className={cn(
              "border-card shadow-primary/20 w-full cursor-zoom-in rounded-md border-8 shadow-lg",
              i % 2 === 0 ? "-rotate-2" : "rotate-[1.5deg]",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.preview}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading="lazy"
              className="block h-auto w-full"
            />
          </button>
        ))}
      </div>
      <Lightbox
        items={photos}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onChange={setActiveIndex}
      />
    </>
  );
}
