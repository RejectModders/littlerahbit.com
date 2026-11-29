"use client";

import { useState } from "react";

import { chip } from "@/lib/utils";
import { GalleryMasonry, type MediaItem } from "./gallery-masonry";

type Photo = MediaItem & { album: string | null };

export function PhotoGallery({ photos }: { photos: Photo[] }) {
  const [album, setAlbum] = useState<string | null>(null); // null = all
  const albums = [
    ...new Set(photos.flatMap((p) => (p.album ? [p.album] : []))),
  ].sort((a, b) => a.localeCompare(b));

  return (
    <div className="flex flex-col gap-4">
      {albums.length > 0 ? (
        <div role="group" aria-label="Albums" className="flex flex-wrap gap-2">
          {[null, ...albums].map((name) => (
            <button
              // Album names cannot contain a slash, so this key is free.
              key={name ?? "/all"}
              type="button"
              aria-pressed={album === name}
              onClick={() => setAlbum(name)}
              className={chip(album === name)}
            >
              {name ?? "All"}
            </button>
          ))}
        </div>
      ) : null}
      {/* Keyed, so the fade plays again when the album changes. */}
      <GalleryMasonry
        key={album ?? "/all"}
        media={album ? photos.filter((p) => p.album === album) : photos}
        className="rise"
      />
    </div>
  );
}
