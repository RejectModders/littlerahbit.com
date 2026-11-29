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
    noAlbum: boolean;
  };
  albums: string[];
  /** How many diary entries, profiles and wishlist items show this picture. */
  uses: { diary: number; profiles: number; wishlist: number };
};

function warning({ diary, profiles, wishlist }: Props["uses"]) {
  const total = diary + profiles + wishlist;
  if (total === 0) {
    return "Delete this picture for good? The original file is deleted too.";
  }
  const users = [
    diary && `${diary} diary ${diary === 1 ? "entry" : "entries"}`,
    profiles && `${profiles} ${profiles === 1 ? "profile" : "profiles"}`,
    wishlist && `${wishlist} wishlist ${wishlist === 1 ? "item" : "items"}`,
  ].filter((part) => typeof part === "string");
  const named = new Intl.ListFormat("en-GB").format(users);
  const from = total === 1 ? "there" : "all of them";
  return `${named} ${total === 1 ? "uses" : "use"} this picture. Deleting it takes it away from ${from} and removes the original file. This cannot be undone.`;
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
            noAlbum={photo.noAlbum}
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
