"use client";

import { Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

import { CARD } from "@/components/admin/page-parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const FIELD =
  "border-primary/75 bg-card rounded-[14px] px-3 text-base md:text-base";
export const BUTTON = "h-14 w-full rounded-full text-lg font-bold";

class UploadError extends Error {}

export async function uploadPhoto(file: File, fields: Record<string, string>) {
  const data = new FormData();
  data.append("file", file);
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  const res = await fetch("/api/upload", { method: "POST", body: data });
  const text = await res.text();
  let reply: { media?: { id: string }; error?: string } = {};
  try {
    reply = JSON.parse(text);
  } catch {
    // Some refusals are plain text.
  }
  if (res.ok && reply.media) return reply.media.id;

  const reason =
    res.status === 401
      ? "you have been signed out."
      : res.status === 429
        ? text
        : (reply.error ??
          (res.status === 413
            ? "file too large."
            : `upload failed (${res.status}).`));
  throw new UploadError(`${file.name} was not added. ${reason}`);
}

/** Runs an upload or server action and collects what to tell her. */
export function useTask() {
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();

  function run(task: () => Promise<string[] | undefined>) {
    setErrors([]);
    startTransition(async () => {
      try {
        setErrors((await task()) ?? []);
      } catch (err) {
        // A successful action redirects by throwing.
        unstable_rethrow(err);
        setErrors([
          err instanceof UploadError
            ? err.message
            : "that did not work. check your connection and that you are still signed in, then try again.",
        ]);
      }
    });
  }

  return { errors, setErrors, pending, run };
}

export function FormErrors({ errors }: { errors: string[] }) {
  if (errors.length === 0) return null;
  return (
    <div
      role="alert"
      className="border-destructive text-destructive max-h-[35dvh] overflow-y-auto rounded-3xl border-2 p-4 font-bold wrap-anywhere"
    >
      <p>that did not go through. everything you wrote is still here.</p>
      <ul className="list-disc pl-5">
        {errors.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
      {errors.some((message) => message.includes("signed")) ? (
        <Link
          href="/admin/login"
          target="_blank"
          className="inline-flex min-h-11 items-center underline underline-offset-4"
        >
          open sign in in a new tab
        </Link>
      ) : null}
    </div>
  );
}

/**
 * The shape of every editing screen: one or two cards, then the save button,
 * which stays within reach while she scrolls.
 */
export function AdminForm({
  onSubmit,
  pending,
  errors,
  saveLabel,
  extra,
  side,
  children,
}: {
  onSubmit: () => void;
  pending: boolean;
  errors: string[];
  saveLabel: string;
  /** A quieter second way to save, under the main button. */
  extra?: { label: string; onClick: () => void };
  /** A second card, beside the first on wide screens. */
  side?: React.ReactNode;
  children: React.ReactNode;
}) {
  const card = cn(CARD, "flex min-w-0 flex-col gap-4");
  return (
    // The server checks every field, so all the problems show together.
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {/* Locked while saving, so nothing typed meanwhile is dropped. */}
      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
        <div
          className={cn(
            "grid grid-cols-1 gap-4",
            side && "min-[1100px]:grid-cols-2",
          )}
        >
          <div className={card}>{children}</div>
          {side ? <div className={card}>{side}</div> : null}
        </div>
        <div
          data-save-bar
          className="bg-card border-orchid sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 rounded-[36px] border-2 border-dashed p-2 shadow-lg md:bottom-4"
        >
          <FormErrors errors={errors} />
          <Button
            type="submit"
            className={cn(BUTTON, "md:max-w-sm md:self-center")}
          >
            {pending ? "one moment..." : saveLabel}
          </Button>
          {extra ? (
            <Button
              type="button"
              variant="outline"
              onClick={extra.onClick}
              className={cn(
                BUTTON,
                "h-12 text-base md:max-w-sm md:self-center",
              )}
            >
              {extra.label}
            </Button>
          ) : null}
        </div>
      </fieldset>
    </form>
  );
}

export function ConfirmDelete({
  label,
  question,
  pending,
  onConfirm,
}: {
  label: string;
  question: React.ReactNode;
  pending: boolean;
  onConfirm: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        disabled={pending}
        onClick={() => setConfirming(true)}
        className="bg-accent text-berry hover:bg-accent/80 hover:text-berry dark:hover:bg-accent/80 h-12 self-center rounded-full px-6 text-base font-bold"
      >
        <Trash2 aria-hidden="true" />
        {label}
      </Button>
    );
  }
  return (
    <div className="border-destructive bg-card flex w-full max-w-md flex-col gap-3 self-center rounded-3xl border-2 p-4">
      <p className="font-bold">{question}</p>
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={onConfirm}
        className={BUTTON}
      >
        yes, delete it
      </Button>
      <Button
        type="button"
        variant="outline"
        autoFocus
        disabled={pending}
        onClick={() => setConfirming(false)}
        className={BUTTON}
      >
        keep it
      </Button>
    </div>
  );
}

/** A big tick box with its words beside it. */
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="border-primary/75 bg-secondary flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border p-3 font-bold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-primary size-6 shrink-0"
      />
      {label}
    </label>
  );
}

export function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="text-base font-bold">
        {label}
      </Label>
      {children}
    </div>
  );
}

/** A short list she can add to and take from. */
export function Rows<T>({
  title,
  noun,
  items,
  blank,
  onChange,
  field,
  wide = false,
}: {
  title: string;
  noun: string;
  items: T[];
  blank: T;
  onChange: (next: T[]) => void;
  field: (item: T, set: (next: T) => void, name: string) => React.ReactNode;
  /** Two beside each other on wide screens. */
  wide?: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-script text-heading mb-2 text-[28px] leading-tight font-bold">
        {title}
      </legend>
      <div className="flex flex-col gap-3">
        {items.length > 0 ? (
          <div
            className={cn(
              "grid grid-cols-1 gap-3",
              wide &&
                "min-[1100px]:grid-cols-2 min-[1100px]:*:last:odd:col-span-2 min-[1100px]:*:not-first:last:odd:w-[calc(50%-6px)] min-[1100px]:*:not-first:last:odd:justify-self-center",
            )}
          >
            {items.map((item, i) => (
              <div key={i} className="flex min-w-0 items-start gap-1">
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
                  aria-label={`remove ${noun} ${i + 1}`}
                  className="size-12 rounded-full"
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        ) : null}
        <Button
          type="button"
          variant="outline"
          onClick={() => onChange([...items, blank])}
          className="border-primary/75 text-heading h-12 rounded-full border-dashed text-base font-bold"
        >
          <Plus aria-hidden="true" />
          add a {noun}
        </Button>
      </div>
    </fieldset>
  );
}

/** A list of plain notes, one box each. */
export function TextRows({
  title,
  noun,
  items,
  maxLength,
  multiline = false,
  onChange,
}: {
  title: string;
  noun: string;
  items: string[];
  maxLength: number;
  multiline?: boolean;
  onChange: (next: string[]) => void;
}) {
  return (
    <Rows
      title={title}
      noun={noun}
      items={items}
      blank=""
      onChange={onChange}
      field={(text, change, name) => {
        const shared = {
          "aria-label": name,
          maxLength,
          value: text,
          onChange: (e: { target: { value: string } }) =>
            change(e.target.value),
        };
        return multiline ? (
          <Textarea {...shared} rows={3} className={`${FIELD} py-3`} />
        ) : (
          <Input {...shared} className={`${FIELD} h-12`} />
        );
      }}
    />
  );
}
