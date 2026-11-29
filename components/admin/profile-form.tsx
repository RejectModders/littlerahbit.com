"use client";

import { nanoid } from "nanoid";
import { useState } from "react";

import {
  deleteProfileAction,
  saveProfileAction,
} from "@/app/_actions/profiles";
import {
  AdminForm,
  ConfirmDelete,
  Field,
  FIELD,
  Rows,
  TextRows,
  useTask,
} from "@/components/admin/form-parts";
import { PhotoPicker, usePhotos } from "@/components/admin/photo-picker";
import { Input } from "@/components/ui/input";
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

  function save() {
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
    <TextRows
      title={title}
      noun={noun}
      items={values[key]}
      maxLength={maxLength}
      multiline={key !== "traits"}
      onChange={(next) => set({ [key]: next })}
    />
  );

  return (
    <>
      <AdminForm
        onSubmit={save}
        pending={pending}
        errors={errors}
        saveLabel="save profile"
        side={
          <>
            {kind === "pet" ? (
              textRows("traits", "personality traits", "trait", 60)
            ) : (
              <Rows
                title="special dates"
                noun="date"
                items={values.dates}
                blank={{ label: "", date: "" }}
                onChange={(dates) => set({ dates })}
                field={(row, change, name) => (
                  <>
                    <Input
                      aria-label={`name of ${name}`}
                      placeholder="what is it?"
                      maxLength={100}
                      value={row.label}
                      onChange={(e) =>
                        change({ ...row, label: e.target.value })
                      }
                      className={`${FIELD} h-12`}
                    />
                    <Input
                      type="date"
                      aria-label={`day of ${name}`}
                      value={row.date}
                      onChange={(e) => change({ ...row, date: e.target.value })}
                      className={`${FIELD} h-12`}
                    />
                  </>
                )}
              />
            )}
            {textRows("memories", "favourite memories", "memory", 2000)}
            {kind === "pet"
              ? textRows("facts", "fun facts", "fun fact", 500)
              : null}
          </>
        }
      >
        <Field id="name" label="name">
          <Input
            id="name"
            required
            maxLength={100}
            value={values.name}
            onChange={(e) => set({ name: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </Field>
        {kind === "person" ? (
          <Field id="relation" label="who they are to you">
            <select
              id="relation"
              value={values.relation ?? ""}
              onChange={(e) =>
                set({ relation: e.target.value as Values["relation"] })
              }
              className={cn(FIELD, "h-12 w-full border")}
            >
              {RELATIONS.map((relation) => (
                <option key={relation} value={relation}>
                  {relation}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Field id="birthday" label="birthday (optional)">
            <Input
              id="birthday"
              type="date"
              value={values.birthday}
              onChange={(e) => set({ birthday: e.target.value })}
              className={`${FIELD} h-12`}
            />
          </Field>
        )}
        <Field id="description" label="description (optional)">
          <Textarea
            id="description"
            rows={4}
            maxLength={5000}
            value={values.description}
            onChange={(e) => set({ description: e.target.value })}
            className={`${FIELD} py-3`}
          />
        </Field>
        <PhotoPicker
          label="add pictures from camera roll (optional)"
          photos={photos}
          onChange={setPhotos}
          chooseMain
        />
      </AdminForm>

      {profile ? (
        <ConfirmDelete
          label="delete this profile"
          question="delete this profile for good? its pictures stay in your photo library."
          pending={pending}
          onConfirm={() => run(() => deleteProfileAction(id))}
        />
      ) : null}
    </>
  );
}
