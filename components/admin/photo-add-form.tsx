"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { AdminForm, uploadPhoto, useTask } from "@/components/admin/form-parts";
import {
  albumOf,
  PhotoFields,
  type PhotoText,
} from "@/components/admin/photo-fields";
import { PhotoPicker, usePhotos } from "@/components/admin/photo-picker";

export function PhotoAddForm({ albums }: { albums: string[] }) {
  const router = useRouter();
  const { photos, setPhotos } = usePhotos();
  const [text, setText] = useState<PhotoText>({
    album: "",
    newAlbum: null,
    caption: "",
    description: "",
  });
  const [saved, setSaved] = useState(0);
  const { errors, setErrors, pending, run } = useTask();

  function save() {
    if (photos.length === 0) {
      setErrors(["choose at least one picture."]);
      return;
    }
    run(async () => {
      let done = saved;
      for (const photo of photos) {
        // The same id on a second try, so a lost reply cannot make two copies.
        await uploadPhoto(photo.file!, {
          id: photo.key,
          album: albumOf(text),
          caption: text.caption,
          description: text.description,
        });
        // Taken off the list, so a second try does not upload it again.
        URL.revokeObjectURL(photo.src);
        setPhotos((list) => list.filter((p) => p.key !== photo.key));
        setSaved(++done);
      }
      router.push(`/admin/photos?added=${done}`);
      return undefined;
    });
  }

  return (
    <AdminForm
      onSubmit={save}
      pending={pending}
      errors={errors}
      saveLabel="save to gallery"
      side={
        <>
          <PhotoFields value={text} onChange={setText} albums={albums} />
          {photos.length > 1 ? (
            <p className="text-muted-foreground text-sm">
              these words go on every picture you chose. you can change each one
              later.
            </p>
          ) : null}
        </>
      }
    >
      <PhotoPicker
        label="choose from camera roll"
        photos={photos}
        onChange={setPhotos}
      />
      {saved > 0 ? (
        <p role="status" className="bg-secondary rounded-2xl p-4 font-bold">
          saved so far: {saved}. only the pictures still shown here are left.
        </p>
      ) : null}
    </AdminForm>
  );
}
