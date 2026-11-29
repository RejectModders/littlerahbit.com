"use client";

import { useState } from "react";

import { deletePhotoAction, savePhotoAction } from "@/app/_actions/photos";
import {
  BUTTON,
  ConfirmDelete,
  FormErrors,
  useTask,
} from "@/components/admin/form-parts";
import {
  albumOf,
  PhotoFields,
  type PhotoText,
} from "@/components/admin/photo-fields";
import { Button } from "@/components/ui/button";

type Props = {
  photo: {
    id: string;
    album: string;
    caption: string;
    description: string;
    diary: boolean;
  };
  albums: string[];
  /** How many diary entries show this picture. */
  uses: number;
};

function warning(uses: number) {
  if (uses === 0) {
    return "Delete this picture for good? The original file is deleted too.";
  }
  const entries =
    uses === 1 ? "1 diary entry uses" : `${uses} diary entries use`;
  return `${entries} this picture. Deleting it takes it out of ${
    uses === 1 ? "that entry" : "those entries"
  } and removes the original file. This cannot be undone.`;
}

export function PhotoEditForm({ photo, albums, uses }: Props) {
  const [text, setText] = useState<PhotoText>({
    album: photo.album,
    newAlbum: null,
    caption: photo.caption,
    description: photo.description,
  });
  const { errors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(() =>
      savePhotoAction({
        id: photo.id,
        album: albumOf(text),
        caption: text.caption,
        description: text.description,
      }),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={save}>
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
          <PhotoFields
            value={text}
            onChange={setText}
            albums={albums}
            diary={photo.diary}
          />
          <FormErrors errors={errors} />
          <Button type="submit" className={BUTTON}>
            {pending ? "One moment..." : "Save changes"}
          </Button>
        </fieldset>
      </form>

      <ConfirmDelete
        label="Delete this picture"
        question={warning(uses)}
        pending={pending}
        onConfirm={() => run(() => deletePhotoAction({ id: photo.id, uses }))}
      />
    </div>
  );
}
