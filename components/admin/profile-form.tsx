"use client";

import { Plus, X } from "lucide-react";
import { nanoid } from "nanoid";
import { useState } from "react";

import {
  deleteProfileAction,
  saveProfileAction,
} from "@/app/_actions/profiles";
import {
  BUTTON,
  ConfirmDelete,
  FIELD,
  FormErrors,
  useTask,
} from "@/components/admin/form-parts";
import { PhotoPicker, usePhotos } from "@/components/admin/photo-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PROFILE_FOLDER } from "@/lib/photo-types";
import { RELATIONS, type ProfileKind } from "@/lib/profile-types";
import { cn } from "@/lib/utils";

type Values = {
  name: string;
  relation: (typeof RELATIONS)[number] | null;
  birthday: string;
  description: string;
  memories: string[];
  dates: { label: string; date: string }[];
  traits: string[];
  facts: string[];
};

type Props = {
  kind: ProfileKind;
  profile?: Values & {
    id: string;
    photos: { mediaId: string; src: string }[];
  };
};

/** A short list she can add to and take from. */
function Rows<T>({
  title,
  noun,
  items,
  blank,
  onChange,
  field,
}: {
  title: string;
  noun: string;
  items: T[];
  blank: T;
  onChange: (next: T[]) => void;
  field: (item: T, set: (next: T) => void, name: string) => React.ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-base font-bold">{title}</legend>
      <div className="flex flex-col gap-3">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-1">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              {field(
                item,
                (next) =>
                  onChange(items.map((old, n) => (n === i ? next : old))),
                `${noun} ${i + 1}`,
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onChange(items.filter((_, n) => n !== i))}
              aria-label={`Remove ${noun} ${i + 1}`}
              className="size-12 rounded-full"
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => onChange([...items, blank])}
          className="border-primary/75 h-12 rounded-full text-base font-bold"
        >
          <Plus aria-hidden="true" />
          Add a {noun}
        </Button>
      </div>
    </fieldset>
  );
}

export function ProfileForm({ kind, profile }: Props) {
  // Made here, so pressing Save again can never create a second copy.
  const [id] = useState(() => profile?.id ?? nanoid());
  const [values, setValues] = useState<Values>(() => ({
    name: profile?.name ?? "",
    relation: kind === "person" ? (profile?.relation ?? "friend") : null,
    birthday: profile?.birthday ?? "",
    description: profile?.description ?? "",
    memories: profile?.memories ?? [],
    dates: profile?.dates ?? [],
    traits: profile?.traits ?? [],
    facts: profile?.facts ?? [],
  }));
  const set = (part: Partial<Values>) =>
    setValues((old) => ({ ...old, ...part }));
  const { photos, setPhotos, upload } = usePhotos(profile?.photos);
  const { errors, pending, run } = useTask();

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(async () => {
      const mediaIds = await upload(PROFILE_FOLDER);
      return saveProfileAction({ ...values, id, kind, mediaIds });
    });
  }

  const textRows = (
    key: "memories" | "traits" | "facts",
    title: string,
    noun: string,
    maxLength: number,
  ) => (
    <Rows
      title={title}
      noun={noun}
      items={values[key]}
      blank=""
      onChange={(next) => set({ [key]: next })}
      field={(text, change, name) => {
        const shared = {
          "aria-label": name,
          maxLength,
          value: text,
          onChange: (e: { target: { value: string } }) =>
            change(e.target.value),
        };
        return key === "traits" ? (
          <Input {...shared} className={`${FIELD} h-12`} />
        ) : (
          <Textarea {...shared} rows={3} className={`${FIELD} py-3`} />
        );
      }}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={save}>
        {/* Locked while saving, so nothing typed meanwhile is dropped. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name" className="text-base font-bold">
              Name
            </Label>
            <Input
              id="name"
              required
              maxLength={100}
              value={values.name}
              onChange={(e) => set({ name: e.target.value })}
              className={`${FIELD} h-12`}
            />
          </div>
          {kind === "person" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="relation" className="text-base font-bold">
                Who they are to you
              </Label>
              <select
                id="relation"
                value={values.relation ?? ""}
                onChange={(e) =>
                  set({ relation: e.target.value as Values["relation"] })
                }
                className={cn(FIELD, "h-12 w-full border capitalize")}
              >
                {RELATIONS.map((relation) => (
                  <option key={relation} value={relation}>
                    {relation}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Label htmlFor="birthday" className="text-base font-bold">
                Birthday (optional)
              </Label>
              <Input
                id="birthday"
                type="date"
                value={values.birthday}
                onChange={(e) => set({ birthday: e.target.value })}
                className={`${FIELD} h-12`}
              />
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="description" className="text-base font-bold">
              Description (optional)
            </Label>
            <Textarea
              id="description"
              rows={4}
              maxLength={5000}
              value={values.description}
              onChange={(e) => set({ description: e.target.value })}
              className={`${FIELD} py-3`}
            />
          </div>

          <PhotoPicker
            label="Add pictures from camera roll (optional)"
            photos={photos}
            onChange={setPhotos}
            chooseMain
          />

          {kind === "pet" ? (
            textRows("traits", "Personality traits", "trait", 60)
          ) : (
            <Rows
              title="Special dates"
              noun="date"
              items={values.dates}
              blank={{ label: "", date: "" }}
              onChange={(dates) => set({ dates })}
              field={(row, change, name) => (
                <>
                  <Input
                    aria-label={`Name of ${name}`}
                    placeholder="What is it?"
                    maxLength={100}
                    value={row.label}
                    onChange={(e) => change({ ...row, label: e.target.value })}
                    className={`${FIELD} h-12`}
                  />
                  <Input
                    type="date"
                    aria-label={`Day of ${name}`}
                    value={row.date}
                    onChange={(e) => change({ ...row, date: e.target.value })}
                    className={`${FIELD} h-12`}
                  />
                </>
              )}
            />
          )}
          {textRows("memories", "Favourite memories", "memory", 2000)}
          {kind === "pet"
            ? textRows("facts", "Fun facts", "fun fact", 500)
            : null}

          <FormErrors errors={errors} />

          <Button type="submit" className={BUTTON}>
            {pending ? "One moment..." : "Save profile"}
          </Button>
        </fieldset>
      </form>

      {profile ? (
        <ConfirmDelete
          label="Delete this profile"
          question="Delete this profile for good? Its pictures stay in your photo library."
          pending={pending}
          onConfirm={() => run(() => deleteProfileAction(id))}
        />
      ) : null}
    </div>
  );
}
