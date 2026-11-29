"use client";

import { useState } from "react";

import { saveAboutAction } from "@/app/_actions/about";
import {
  BUTTON,
  Field,
  FIELD,
  FormErrors,
  TextRows,
  useTask,
} from "@/components/admin/form-parts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ABOUT_LISTS, type About } from "@/lib/about-types";

export function AboutForm({ about }: { about: About }) {
  const [values, setValues] = useState(about);
  const set = (part: Partial<About>) =>
    setValues((old) => ({ ...old, ...part }));
  const { errors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(() => saveAboutAction(values));
  }

  return (
    <form onSubmit={save}>
      {/* Locked while saving, so nothing typed meanwhile is dropped. */}
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-5">
        <Field id="intro" label="Introduction">
          <Textarea
            id="intro"
            rows={6}
            maxLength={5000}
            value={values.intro}
            onChange={(e) => set({ intro: e.target.value })}
            className={`${FIELD} py-3`}
          />
        </Field>
        {ABOUT_LISTS.map(({ key, title, noun, max }) => (
          <TextRows
            key={key}
            title={title}
            noun={noun}
            items={values[key]}
            maxLength={max}
            multiline={key === "facts"}
            onChange={(next) => set({ [key]: next })}
          />
        ))}

        <FormErrors errors={errors} />

        <Button type="submit" className={BUTTON}>
          {pending ? "One moment..." : "Save About Me"}
        </Button>
      </fieldset>
    </form>
  );
}
