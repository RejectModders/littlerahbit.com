"use client";

import { nanoid } from "nanoid";
import { useState } from "react";

import { deletePageAction, savePageAction } from "@/app/_actions/sections";
import {
  AdminForm,
  ConfirmDelete,
  Field,
  FIELD,
  Toggle,
  useTask,
} from "@/components/admin/form-parts";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Values = {
  title: string;
  subtitle: string;
  description: string;
  published: boolean;
};

type Props = {
  page?: Values & { id: string; sortOrder: number };
  /** Only a page she made can be deleted. */
  canDelete?: boolean;
};

export function PageForm({ page, canDelete = false }: Props) {
  // Made here, so pressing Save again can never create a second copy.
  const [id] = useState(() => page?.id ?? nanoid());
  const [values, setValues] = useState<Values>(() => ({
    title: page?.title ?? "",
    subtitle: page?.subtitle ?? "",
    description: page?.description ?? "",
    published: page?.published ?? true,
  }));
  // Text, so a half-typed number is not turned into something else.
  const [sortOrder, setSortOrder] = useState(page?.sortOrder.toString());
  const set = (part: Partial<Values>) =>
    setValues((old) => ({ ...old, ...part }));
  const { errors, pending, run } = useTask();

  return (
    <>
      <AdminForm
        onSubmit={() => run(() => savePageAction({ ...values, id, sortOrder }))}
        pending={pending}
        errors={errors}
        saveLabel={page ? "save page" : "make this page"}
      >
        <Field id="page-title" label="page name">
          <Input
            id="page-title"
            required
            maxLength={200}
            placeholder="my hobbies"
            value={values.title}
            onChange={(e) => set({ title: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="subtitle" label="small line under the name (optional)">
          <Input
            id="subtitle"
            maxLength={300}
            value={values.subtitle}
            onChange={(e) => set({ subtitle: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Field>
        <Field id="description" label="introduction (optional)">
          <Textarea
            id="description"
            rows={4}
            maxLength={5000}
            value={values.description}
            onChange={(e) => set({ description: e.target.value })}
            className={`${FIELD} py-3`}
          />
        </Field>
        {page ? (
          <Field id="sort-order" label="place in the list (lowest first)">
            <Input
              id="sort-order"
              type="number"
              inputMode="numeric"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </Field>
        ) : null}
        <Toggle
          label="show this page on my site"
          checked={values.published}
          onChange={(published) => set({ published })}
        />
      </AdminForm>

      {page && canDelete ? (
        <ConfirmDelete
          label="delete this page"
          question="delete this page and everything written on it for good? its pictures stay in your photo library."
          pending={pending}
          onConfirm={() => run(() => deletePageAction(id))}
        />
      ) : null}
    </>
  );
}
