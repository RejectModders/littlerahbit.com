"use client";

import { nanoid } from "nanoid";
import { useState } from "react";

import { deleteWishAction, saveWishAction } from "@/app/_actions/wishlist";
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
import { WISHLIST_FOLDER } from "@/lib/photo-types";
import { cn } from "@/lib/utils";

type Values = {
  title: string;
  description: string;
  price: string;
  category: string;
  purchased: boolean;
};

type Props = {
  categories: string[];
  wish?: Values & {
    id: string;
    photos: { mediaId: string; src: string }[];
  };
};

export function WishForm({ categories, wish }: Props) {
  // Made here, so pressing Save again can never create a second copy.
  const [id] = useState(() => wish?.id ?? nanoid());
  const [values, setValues] = useState<Values>(() => ({
    title: wish?.title ?? "",
    description: wish?.description ?? "",
    price: wish?.price ?? "",
    category: wish?.category ?? "",
    purchased: wish?.purchased ?? false,
  }));
  const set = (part: Partial<Values>) =>
    setValues((old) => ({ ...old, ...part }));
  const { photos, setPhotos, upload } = usePhotos(wish?.photos);
  const { errors, pending, run } = useTask();

  function save() {
    run(async () => {
      const [mediaId = null] = await upload(WISHLIST_FOLDER);
      return saveWishAction({ ...values, id, mediaId });
    });
  }

  return (
    <>
      <AdminForm
        onSubmit={save}
        pending={pending}
        errors={errors}
        saveLabel="save wish"
        side={
          <PhotoPicker
            label={
              photos.length > 0
                ? "choose a different picture"
                : "add a picture from camera roll (optional)"
            }
            photos={photos}
            onChange={setPhotos}
            single
          />
        }
      >
        <Field id="title" label="title">
          <Input
            id="title"
            required
            maxLength={100}
            value={values.title}
            onChange={(e) => set({ title: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="description" label="description (optional)">
          <Textarea
            id="description"
            rows={4}
            maxLength={2000}
            value={values.description}
            onChange={(e) => set({ description: e.target.value })}
            className={`${FIELD} py-3`}
          />
        </Field>
        <Field id="price" label="price (optional)">
          <Input
            id="price"
            maxLength={40}
            value={values.price}
            onChange={(e) => set({ price: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="category" label="category (optional)">
          <Input
            id="category"
            list="categories"
            maxLength={48}
            value={values.category}
            onChange={(e) => set({ category: e.target.value })}
            className={`${FIELD} h-12`}
          />
          <datalist id="categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </Field>
        <Field id="status" label="status">
          <select
            id="status"
            value={values.purchased ? "purchased" : "wanted"}
            onChange={(e) => set({ purchased: e.target.value === "purchased" })}
            className={cn(FIELD, "h-12 w-full border")}
          >
            <option value="wanted">still wanted</option>
            <option value="purchased">purchased</option>
          </select>
        </Field>
      </AdminForm>

      {wish ? (
        <ConfirmDelete
          label="delete this wish"
          question="delete this wish for good? its picture stays in your photo library."
          pending={pending}
          onConfirm={() => run(() => deleteWishAction(id))}
        />
      ) : null}
    </>
  );
}
