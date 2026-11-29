"use client";

import { useState } from "react";

import { deletePhotoAction, savePhotoAction } from "@/app/_actions/photos";
import {
  AdminForm,
  ConfirmDelete,
  useTask,
} from "@/components/admin/form-parts";
import {
  albumOf,
  PhotoFields,
  type PhotoText,
} from "@/components/admin/photo-fields";

type Props = {
  photo: {
    id: string;
    album: string;
    caption: string;
    description: string;
    noAlbum: boolean;
  };
  albums: string[];
  /** How many places show this picture, by kind. */
  uses: { diary: number; pages: number; profiles: number; wishlist: number };
  /** The picture itself. */
  children: React.ReactNode;
};

function warning({ diary, pages, profiles, wishlist }: Props["uses"]) {
  const total = diary + pages + profiles + wishlist;
  if (total === 0) {
    return "delete this picture for good? the original file is deleted too.";
  }
  const users = [
    diary && `${diary} diary ${diary === 1 ? "entry" : "entries"}`,
    pages && `${pages} ${pages === 1 ? "part" : "parts"} of your pages`,
    profiles && `${profiles} ${profiles === 1 ? "profile" : "profiles"}`,
    wishlist && `${wishlist} wishlist ${wishlist === 1 ? "item" : "items"}`,
  ].filter((part) => typeof part === "string");
  const named = new Intl.ListFormat("en-GB").format(users);
  const from = total === 1 ? "there" : "all of them";
  return `${named} ${total === 1 ? "uses" : "use"} this picture. deleting it takes it away from ${from} and removes the original file. this cannot be undone.`;
}

export function PhotoEditForm({ photo, albums, uses, children }: Props) {
  const [text, setText] = useState<PhotoText>({
    album: photo.album,
    newAlbum: null,
    caption: photo.caption,
    description: photo.description,
  });
  const { errors, pending, run } = useTask();

  function save() {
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
    <>
      <AdminForm
        onSubmit={save}
        pending={pending}
        errors={errors}
        saveLabel="save changes"
        side={
          <PhotoFields
            value={text}
            onChange={setText}
            albums={albums}
            noAlbum={photo.noAlbum}
          />
        }
      >
        {children}
      </AdminForm>

      <ConfirmDelete
        label="delete this picture"
        question={warning(uses)}
        pending={pending}
        onConfirm={() => run(() => deletePhotoAction({ id: photo.id, uses }))}
      />
    </>
  );
}
