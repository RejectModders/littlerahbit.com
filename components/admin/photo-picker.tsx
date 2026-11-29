"use client";

import { ImagePlus, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";

import { uploadPhoto } from "@/components/admin/form-parts";
import { Button } from "@/components/ui/button";
import { PHOTO_ACCEPT } from "@/lib/photo-types";
import { cn } from "@/lib/utils";

export type PickedPhoto = {
  key: string;
  src: string;
  mediaId?: string;
  file?: File;
};

/** The pictures on a form: those already saved and those waiting to upload. */
export function usePhotos(saved: { mediaId: string; src: string }[] = []) {
  const [photos, setPhotos] = useState<PickedPhoto[]>(() =>
    saved.map((p) => ({ ...p, key: p.mediaId })),
  );

  /** Uploads what is new and returns every media id in order. */
  async function upload(folder: string) {
    const mediaIds: string[] = [];
    for (const photo of photos) {
      // The same id on a second try, so a lost reply cannot make two copies.
      const mediaId =
        photo.mediaId ??
        (await uploadPhoto(photo.file!, { id: photo.key, folder }));
      // Remembered, so a second try does not upload it again.
      setPhotos((list) =>
        list.map((p) => (p.key === photo.key ? { ...p, mediaId } : p)),
      );
      mediaIds.push(mediaId);
    }
    return mediaIds;
  }

  return { photos, setPhotos, upload };
}

export function PhotoPicker({
  label,
  photos,
  onChange,
  chooseMain = false,
  single = false,
}: {
  label: string;
  photos: PickedPhoto[];
  onChange: React.Dispatch<React.SetStateAction<PickedPhoto[]>>;
  /** Marks the first picture as the main one and lets her pick another. */
  chooseMain?: boolean;
  /** One picture only: picking another replaces it. */
  single?: boolean;
}) {
  function addPhotos(files: FileList | null) {
    const added = Array.from(files ?? [], (file) => ({
      key: nanoid(),
      src: URL.createObjectURL(file),
      file,
    }));
    if (added.length === 0) return;
    onChange((list) => (single ? added.slice(0, 1) : [...list, ...added]));
  }

  function removePhoto(photo: PickedPhoto) {
    if (photo.file) URL.revokeObjectURL(photo.src);
    onChange((list) => list.filter((p) => p.key !== photo.key));
  }

  function makeMain(photo: PickedPhoto) {
    onChange((list) => [photo, ...list.filter((p) => p.key !== photo.key)]);
  }

  return (
    <>
      <label className="border-primary bg-secondary text-heading focus-within:ring-ring flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed p-4 text-center font-bold focus-within:ring-3">
        <ImagePlus className="size-8" aria-hidden="true" />
        {label}
        <input
          type="file"
          accept={PHOTO_ACCEPT}
          multiple={!single}
          className="sr-only"
          onChange={(e) => {
            addPhotos(e.target.files);
            // So the same picture can be picked again after removing it.
            e.target.value = "";
          }}
        />
      </label>

      {photos.length > 0 ? (
        <>
          <ul
            className={cn(
              "grid gap-2.5",
              single ? "grid-cols-1" : "grid-cols-2 min-[600px]:grid-cols-3",
            )}
          >
            {photos.map((photo, i) => (
              <li key={photo.key} className="flex min-w-0 flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.src}
                  alt={`Chosen picture ${i + 1}`}
                  className="bg-secondary h-32 w-full rounded-2xl object-contain"
                />
                {!chooseMain ? null : i === 0 ? (
                  <p className="bg-lilac text-heading flex h-11 items-center justify-center rounded-full text-sm font-bold">
                    Main photo
                  </p>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => makeMain(photo)}
                    aria-label={`Make picture ${i + 1} the main photo`}
                    className="h-11 rounded-full font-bold"
                  >
                    Make main
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => removePhoto(photo)}
                  aria-label={`Remove picture ${i + 1}`}
                  className="h-11 rounded-full font-bold"
                >
                  <X aria-hidden="true" />
                  Remove
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-sm">
            Removed pictures that were already saved stay in your photo library.
          </p>
        </>
      ) : null}
    </>
  );
}
