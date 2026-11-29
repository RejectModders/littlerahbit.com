"use client";

import { ImagePlus, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useState, useSyncExternalStore } from "react";

import { deleteDiaryAction, saveDiaryAction } from "@/app/_actions/diary";
import {
  BUTTON,
  ConfirmDelete,
  FIELD,
  FormErrors,
  uploadPhoto,
  useTask,
} from "@/components/admin/form-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PHOTO_ACCEPT } from "@/lib/photo-types";

type Photo = { key: string; src: string; mediaId?: string; file?: File };

type Props = {
  entry?: {
    id: string;
    date: string;
    title: string;
    body: string;
    photos: { mediaId: string; src: string }[];
  };
};

const subscribe = () => () => {};
// The phone's own date, which the server cannot know.
function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

export function DiaryForm({ entry }: Props) {
  // Made here, so pressing Save again can never create a second copy.
  const [id] = useState(() => entry?.id ?? nanoid());
  const today = useSyncExternalStore(subscribe, localToday, () => "");
  const [pickedDate, setDate] = useState(entry?.date || null);
  const date = pickedDate ?? today;
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [photos, setPhotos] = useState<Photo[]>(
    () => entry?.photos.map((p) => ({ ...p, key: p.mediaId })) ?? [],
  );
  const { errors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(async () => {
      const mediaIds: string[] = [];
      for (const photo of photos) {
        // The folder matches `notDiaryPhoto`, which keeps it out of the gallery.
        const mediaId =
          photo.mediaId ??
          (await uploadPhoto(photo.file!, { folder: "diary" }));
        // Remembered, so a second try does not upload it again.
        setPhotos((list) =>
          list.map((p) => (p.key === photo.key ? { ...p, mediaId } : p)),
        );
        mediaIds.push(mediaId);
      }
      return saveDiaryAction({ id, date, title, body, mediaIds });
    });
  }

  function addPhotos(files: FileList | null) {
    const added = Array.from(files ?? [], (file) => ({
      key: nanoid(),
      src: URL.createObjectURL(file),
      file,
    }));
    setPhotos((list) => [...list, ...added]);
  }

  function removePhoto(photo: Photo) {
    if (photo.file) URL.revokeObjectURL(photo.src);
    setPhotos((list) => list.filter((p) => p.key !== photo.key));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={save}>
        {/* Locked while saving, so nothing typed meanwhile is dropped. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="date" className="text-base font-bold">
              Date
            </Label>
            <Input
              id="date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="title" className="text-base font-bold">
              Title
            </Label>
            <Input
              id="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="body" className="text-base font-bold">
              Your words
            </Label>
            <Textarea
              id="body"
              required
              rows={10}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={`${FIELD} min-h-64 py-3 leading-relaxed`}
            />
          </div>

          <label className="border-primary bg-secondary text-heading focus-within:ring-ring flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed p-4 text-center font-bold focus-within:ring-3">
            <ImagePlus className="size-8" aria-hidden="true" />
            Add pictures from camera roll (optional)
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

          {photos.length > 0 ? (
            <>
              <ul className="grid grid-cols-2 gap-2.5 min-[600px]:grid-cols-3">
                {photos.map((photo, i) => (
                  <li key={photo.key} className="flex flex-col gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.src}
                      alt={`Chosen picture ${i + 1}`}
                      className="bg-secondary h-32 w-full rounded-2xl object-contain"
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
              <p className="text-muted-foreground text-sm">
                Removed pictures that were already saved stay in your photo
                library.
              </p>
            </>
          ) : null}

          <FormErrors errors={errors} />

          <Button type="submit" className={BUTTON}>
            {pending ? "One moment..." : "Save to my diary"}
          </Button>
        </fieldset>
      </form>

      {entry ? (
        <ConfirmDelete
          label="Delete this entry"
          question="Delete this entry for good? Its pictures stay in your photo library."
          pending={pending}
          onConfirm={() => run(() => deleteDiaryAction(id))}
        />
      ) : null}
    </div>
  );
}
