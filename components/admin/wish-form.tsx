"use client";

import { nanoid } from "nanoid";
import { useState } from "react";

import { deleteWishAction, saveWishAction } from "@/app/_actions/wishlist";
import {
  BUTTON,
  ConfirmDelete,
  Field,
  FIELD,
  FormErrors,
  useTask,
} from "@/components/admin/form-parts";
import { PhotoPicker, usePhotos } from "@/components/admin/photo-picker";
import { Button } from "@/components/ui/button";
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

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(async () => {
      const [mediaId = null] = await upload(WISHLIST_FOLDER);
      return saveWishAction({ ...values, id, mediaId });
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={save}>
        {/* Locked while saving, so nothing typed meanwhile is dropped. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
          <Field id="title" label="Title">
            <Input
              id="title"
              required
              maxLength={100}
              value={values.title}
              onChange={(e) => set({ title: e.target.value })}
              className={`${FIELD} h-12`}
            />
          </Field>
          <Field id="description" label="Description (optional)">
            <Textarea
              id="description"
              rows={4}
              maxLength={2000}
              value={values.description}
              onChange={(e) => set({ description: e.target.value })}
              className={`${FIELD} py-3`}
            />
          </Field>
          <Field id="price" label="Price (optional)">
            <Input
              id="price"
              maxLength={40}
              value={values.price}
              onChange={(e) => set({ price: e.target.value })}
              className={`${FIELD} h-12`}
            />
          </Field>
          <Field id="category" label="Category (optional)">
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
          <Field id="status" label="Status">
            <select
              id="status"
              value={values.purchased ? "purchased" : "wanted"}
              onChange={(e) =>
                set({ purchased: e.target.value === "purchased" })
              }
              className={cn(FIELD, "h-12 w-full border")}
            >
              <option value="wanted">Still wanted</option>
              <option value="purchased">Purchased</option>
            </select>
          </Field>

          <PhotoPicker
            label="Add a picture from camera roll (optional)"
            photos={photos}
            onChange={setPhotos}
            single
          />

          <FormErrors errors={errors} />

          <Button type="submit" className={BUTTON}>
            {pending ? "One moment..." : "Save wish"}
          </Button>
        </fieldset>
      </form>

      {wish ? (
        <ConfirmDelete
          label="Delete this wish"
          question="Delete this wish for good? Its picture stays in your photo library."
          pending={pending}
          onConfirm={() => run(() => deleteWishAction(id))}
        />
      ) : null}
    </div>
  );
}
