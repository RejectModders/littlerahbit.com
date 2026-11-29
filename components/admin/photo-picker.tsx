"use client";

import { ImagePlus, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";

import { uploadPhoto } from "@/components/admin/form-parts";
import { Button } from "@/components/ui/button";
import { PHOTO_ACCEPT, PHOTO_TYPES, REFUSED_PHOTO } from "@/lib/photo-types";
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
  const [refused, setRefused] = useState<string[]>([]);

  function addPhotos(files: FileList | null) {
    const picked = Array.from(files ?? []);
    // An unknown type is left for the server to check.
    const allowed = (file: File) =>
      !file.type || Object.hasOwn(PHOTO_TYPES, file.type);
    setRefused(picked.filter((f) => !allowed(f)).map((f) => f.name));
    const added = picked.filter(allowed).map((file) => ({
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
    <div className="flex flex-col gap-3">
      {/* The button fills the last space, so the grid always comes out even. */}
      <ul className={cn("grid gap-2.5", !single && "grid-cols-2")}>
        {photos.map((photo, i) => (
          <li key={photo.key} className="flex min-w-0 flex-col gap-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.src}
              alt={`chosen picture ${i + 1}`}
              className="bg-secondary h-36 w-full rounded-2xl object-contain"
            />
            {!chooseMain ? null : i === 0 ? (
              <p className="bg-lilac text-heading flex h-11 items-center justify-center rounded-full text-sm font-bold">
                main photo
              </p>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => makeMain(photo)}
                aria-label={`make picture ${i + 1} the main photo`}
                className="h-11 rounded-full font-bold"
              >
                make main
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => removePhoto(photo)}
              aria-label={`remove picture ${i + 1}`}
              className="h-11 rounded-full font-bold"
            >
              <X aria-hidden="true" />
              remove
            </Button>
          </li>
        ))}
        <li
          className={cn(
            "flex min-w-0",
            !single && photos.length % 2 === 0 && "col-span-2",
          )}
        >
          <label className="border-primary bg-secondary text-heading focus-within:ring-ring flex min-h-36 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed p-4 text-center font-bold focus-within:ring-3">
            <ImagePlus className="size-9" aria-hidden="true" />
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
        </li>
      </ul>

      {refused.length > 0 ? (
        <p role="alert" className="text-destructive font-bold wrap-anywhere">
          not added: {refused.join(", ")}. {REFUSED_PHOTO}
        </p>
      ) : null}
      {photos.some((photo) => !photo.file) ? (
        <p className="text-muted-foreground text-sm">
          removed pictures that were already saved stay in your photo library.
        </p>
      ) : null}
    </div>
  );
}
