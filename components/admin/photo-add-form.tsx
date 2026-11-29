"use client";

import { ImagePlus, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  BUTTON,
  FormErrors,
  uploadPhoto,
  useTask,
} from "@/components/admin/form-parts";
import {
  albumOf,
  PhotoFields,
  type PhotoText,
} from "@/components/admin/photo-fields";
import { Button } from "@/components/ui/button";
import { PHOTO_ACCEPT, PHOTO_TYPES, REFUSED_PHOTO } from "@/lib/photo-types";

type Chosen = { id: string; src: string; file: File };

export function PhotoAddForm({ albums }: { albums: string[] }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<Chosen[]>([]);
  const [text, setText] = useState<PhotoText>({
    album: "",
    newAlbum: null,
    caption: "",
    description: "",
  });
  const [saved, setSaved] = useState(0);
  const [refused, setRefused] = useState<string[]>([]);
  const { errors, setErrors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (photos.length === 0) {
      setErrors(["Choose at least one picture."]);
      return;
    }
    run(async () => {
      let done = saved;
      for (const photo of photos) {
        // The same id on a second try, so a lost reply cannot make two copies.
        await uploadPhoto(photo.file, {
          id: photo.id,
          album: albumOf(text),
          caption: text.caption,
          description: text.description,
        });
        // Taken off the list, so a second try does not upload it again.
        removePhoto(photo);
        setSaved(++done);
      }
      router.push(`/admin/photos?added=${done}`);
      return undefined;
    });
  }

  function addPhotos(files: FileList | null) {
    const picked = Array.from(files ?? []);
    // An unknown type is left for the server to check.
    const allowed = (file: File) =>
      !file.type || Object.hasOwn(PHOTO_TYPES, file.type);
    setRefused(picked.filter((f) => !allowed(f)).map((f) => f.name));
    const added = picked.filter(allowed).map((file) => ({
      id: nanoid(),
      src: URL.createObjectURL(file),
      file,
    }));
    setPhotos((list) => [...list, ...added]);
  }

  function removePhoto(photo: Chosen) {
    URL.revokeObjectURL(photo.src);
    setPhotos((list) => list.filter((p) => p.id !== photo.id));
  }

  return (
    <form onSubmit={save}>
      {/* Locked while saving, so nothing typed meanwhile is dropped. */}
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
        <label className="border-primary bg-secondary text-heading focus-within:ring-ring flex min-h-[150px] cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed p-4 text-center font-bold focus-within:ring-3">
          <ImagePlus className="size-9" aria-hidden="true" />
          Choose from camera roll
          <input
            type="file"
            accept={PHOTO_ACCEPT}
            multiple
            className="sr-only"
            onChange={(e) => {
              addPhotos(e.target.files);
              // So the same picture can be picked again after removing it.
              e.target.value = "";
            }}
          />
        </label>

        {refused.length > 0 ? (
          <p role="alert" className="text-destructive font-bold wrap-anywhere">
            Not added: {refused.join(", ")}. {REFUSED_PHOTO}
          </p>
        ) : null}

        {photos.length > 0 ? (
          <ul className="grid grid-cols-3 gap-2.5">
            {photos.map((photo, i) => (
              <li key={photo.id} className="flex min-w-0 flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.src}
                  alt={`Chosen picture ${i + 1}`}
                  className="bg-secondary h-[100px] w-full rounded-2xl object-contain"
                />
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
        ) : null}

        <PhotoFields value={text} onChange={setText} albums={albums} />
        {photos.length > 1 ? (
          <p className="text-muted-foreground text-sm">
            These words go on every picture you chose. You can change each one
            later.
          </p>
        ) : null}

        {saved > 0 ? (
          <p role="status" className="bg-secondary rounded-2xl p-4 font-bold">
            Saved so far: {saved}. Only the pictures still shown here are left.
          </p>
        ) : null}
        <FormErrors errors={errors} />

        <Button type="submit" className={BUTTON}>
          {pending ? "One moment..." : "Save to gallery"}
        </Button>
      </fieldset>
    </form>
  );
}
