"use client";

import { nanoid } from "nanoid";
import { useState } from "react";

import {
  deletePageEntryAction,
  savePageEntryAction,
} from "@/app/_actions/sections";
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
import { PAGE_FOLDER } from "@/lib/photo-types";

type Props = {
  sectionId: string;
  /** A note under the photos: words only, in an order she picks. */
  note?: boolean;
  entry?: {
    id: string;
    title: string;
    body: string;
    date: string;
    sortOrder: number;
    photos: { mediaId: string; src: string }[];
  };
};

export function EntryForm({ sectionId, note = false, entry }: Props) {
  // Made here, so pressing Save again can never create a second copy.
  const [id] = useState(() => entry?.id ?? nanoid());
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [date, setDate] = useState(entry?.date ?? "");
  const [sortOrder, setSortOrder] = useState(entry?.sortOrder.toString());
  const { photos, setPhotos, upload } = usePhotos(entry?.photos);
  const { errors, pending, run } = useTask();

  function save() {
    run(async () => {
      const mediaIds = await upload(PAGE_FOLDER);
      // A new one goes last unless she picks a place.
      const place = note && sortOrder ? sortOrder : undefined;
      return savePageEntryAction({
        id,
        sectionId,
        title,
        body,
        date,
        sortOrder: place,
        mediaIds,
      });
    });
  }

  return (
    <>
      <AdminForm
        onSubmit={save}
        pending={pending}
        errors={errors}
        saveLabel={note ? "save note" : "save to this page"}
        side={
          note ? undefined : (
            <PhotoPicker
              label="add pictures from camera roll (optional)"
              photos={photos}
              onChange={setPhotos}
            />
          )
        }
      >
        <Field id="title" label="heading (optional)">
          <Input
            id="title"
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="body" label="your words">
          <Textarea
            id="body"
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`${FIELD} min-h-48 py-3 leading-relaxed`}
          />
        </Field>
        {note ? (
          <Field id="sort-order" label="place in the list (lowest first)">
            <Input
              id="sort-order"
              type="number"
              inputMode="numeric"
              value={sortOrder ?? ""}
              onChange={(e) => setSortOrder(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </Field>
        ) : (
          <Field id="date" label="date (optional)">
            <Input
              id="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </Field>
        )}
      </AdminForm>

      {entry ? (
        <ConfirmDelete
          label={note ? "delete this note" : "delete this part"}
          question="delete this for good? its pictures stay in your photo library."
          pending={pending}
          onConfirm={() => run(() => deletePageEntryAction(id))}
        />
      ) : null}
    </>
  );
}
