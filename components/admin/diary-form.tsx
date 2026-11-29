"use client";

import { nanoid } from "nanoid";
import { useState, useSyncExternalStore } from "react";

import { deleteDiaryAction, saveDiaryAction } from "@/app/_actions/diary";
import {
  BUTTON,
  ConfirmDelete,
  FIELD,
  FormErrors,
  useTask,
} from "@/components/admin/form-parts";
import { PhotoPicker, usePhotos } from "@/components/admin/photo-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
  const { photos, setPhotos, upload } = usePhotos(entry?.photos);
  const { errors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(async () => {
      // The folder matches `galleryPhoto`, which keeps it out of the gallery.
      const mediaIds = await upload("diary");
      return saveDiaryAction({ id, date, title, body, mediaIds });
    });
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

          <PhotoPicker
            label="Add pictures from camera roll (optional)"
            photos={photos}
            onChange={setPhotos}
          />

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
