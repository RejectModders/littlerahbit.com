"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";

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
