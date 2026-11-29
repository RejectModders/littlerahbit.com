"use client";

import { useState } from "react";

import { Lightbox, type LightboxItem } from "./lightbox";

type Photo = LightboxItem & { preview: string; thumb: string };

/** The main picture with the others in a row under it. */
export function ProfilePhotos({ photos }: { photos: Photo[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [main, ...rest] = photos;
  if (!main) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setActiveIndex(0)}
        aria-label={`open larger: ${main.alt}`}
        // Caps the height at 28rem and holds the space while loading.
        style={{ maxWidth: `${(28 * main.width) / main.height}rem` }}
        className="mx-auto block w-full cursor-zoom-in rounded-[20px]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={main.preview}
          alt={main.alt}
          width={main.width}
          height={main.height}
          className="bg-secondary block h-auto w-full rounded-[20px]"
        />
      </button>
      {rest.length > 0 ? (
        <ul className="flex flex-wrap justify-center gap-2">
          {rest.map((photo, i) => (
            <li key={photo.src}>
              <button
                type="button"
                onClick={() => setActiveIndex(i + 1)}
                aria-label={`open larger: ${photo.alt}`}
                className="bg-secondary block size-[72px] cursor-zoom-in overflow-hidden rounded-xl"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.thumb}
                  alt=""
                  loading="lazy"
                  className="size-full object-contain"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <Lightbox
        items={photos}
        activeIndex={activeIndex}
        onClose={() => setActiveIndex(null)}
        onChange={setActiveIndex}
      />
    </>
  );
}
