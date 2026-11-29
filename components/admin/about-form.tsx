"use client";

import { useState } from "react";

import { saveAboutAction } from "@/app/_actions/about";
import {
  AdminForm,
  Field,
  FIELD,
  TextRows,
  useTask,
} from "@/components/admin/form-parts";
import { Textarea } from "@/components/ui/textarea";
import { ABOUT_LISTS, type About } from "@/lib/about-types";

export function AboutForm({ about }: { about: About }) {
  const [values, setValues] = useState(about);
  const set = (part: Partial<About>) =>
    setValues((old) => ({ ...old, ...part }));
  const { errors, pending, run } = useTask();

  // The introduction and two lists in one card, three lists in the other.
  const lists = ABOUT_LISTS.map(({ key, title, noun, max }) => (
    <TextRows
      key={key}
      title={title}
      noun={noun}
      items={values[key]}
      maxLength={max}
      multiline={key === "facts"}
      onChange={(next) => set({ [key]: next })}
    />
  ));

  return (
    <AdminForm
      onSubmit={() => run(() => saveAboutAction(values))}
      pending={pending}
      errors={errors}
      saveLabel="save about me"
      side={lists.slice(2)}
    >
      <Field id="intro" label="introduction">
        <Textarea
          id="intro"
          rows={6}
          maxLength={5000}
          value={values.intro}
          onChange={(e) => set({ intro: e.target.value })}
          className={`${FIELD} py-3`}
        />
      </Field>
      {lists.slice(0, 2)}
    </AdminForm>
  );
}
