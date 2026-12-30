"use client";

import { nanoid } from "nanoid";
import { useState, useSyncExternalStore } from "react";

import { deleteDiaryAction, saveDiaryAction } from "@/app/_actions/diary";
import {
  AdminForm,
  ConfirmDelete,
  Field,
  FIELD,
  useTask,
} from "@/components/admin/form-parts";
import { PhotoPicker, usePhotos } from "@/components/admin/photo-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  entry?: {
    id: string;
    published: boolean;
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

  function save(draft = false) {
    run(async () => {
      // The folder matches `galleryPhoto`, which keeps it out of the gallery.
      const mediaIds = await upload("diary");
      return saveDiaryAction(
        // A date she never picked stays open, so the draft shows today again.
        { id, date: draft ? pickedDate : date, title, body, mediaIds },
        draft,
      );
    });
  }

  return (
    <>
      <AdminForm
        onSubmit={() => save()}
        pending={pending}
        errors={errors}
        saveLabel="save to my diary"
        extra={{
          // A saved entry that is already out takes itself down.
          label: entry?.published ? "hide it as a draft" : "save as a draft",
          onClick: () => save(true),
        }}
        side={
          <PhotoPicker
            label="add pictures from camera roll (optional)"
            photos={photos}
            onChange={setPhotos}
          />
        }
      >
        <Field id="date" label="date">
          <Input
            id="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="title" label="title">
          <Input
            id="title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="body" label="your words">
          <Textarea
            id="body"
            required
            rows={10}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`${FIELD} min-h-64 py-3 leading-relaxed`}
          />
        </Field>
      </AdminForm>

      {entry ? (
        <ConfirmDelete
          label="delete this entry"
          question="delete this entry for good? its pictures stay in your photo library."
          pending={pending}
          onConfirm={() => run(() => deleteDiaryAction(id))}
        />
      ) : null}
    </>
  );
}
