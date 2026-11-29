"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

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
      ? "You have been signed out."
      : res.status === 429
        ? text
        : (reply.error ?? `Upload failed (${res.status}).`);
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
            : "That did not work. Check your connection and that you are still signed in, then try again.",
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
      className="border-destructive text-destructive rounded-2xl border-2 p-4 font-bold wrap-anywhere"
    >
      <p>That did not go through. Everything you wrote is still here.</p>
      {errors.map((message) => (
        <p key={message}>{message}</p>
      ))}
      <Link
        href="/admin/login"
        target="_blank"
        className="inline-flex min-h-11 items-center underline underline-offset-4"
      >
        Open sign in in a new tab
      </Link>
    </div>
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
        className="text-destructive hover:text-destructive h-12 rounded-full text-base font-bold"
      >
        {label}
      </Button>
    );
  }
  return (
    <div className="border-destructive flex flex-col gap-3 rounded-3xl border-2 p-4">
      <p className="font-bold">{question}</p>
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={onConfirm}
        className={BUTTON}
      >
        Yes, delete it
      </Button>
      <Button
        type="button"
        variant="outline"
        autoFocus
        disabled={pending}
        onClick={() => setConfirming(false)}
        className={BUTTON}
      >
        Keep it
      </Button>
    </div>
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
