"use client";

import { ImagePlus, X } from "lucide-react";
import { nanoid } from "nanoid";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";

import { deleteDiaryAction, saveDiaryAction } from "@/app/_actions/diary";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type Photo = { key: string; src: string; mediaId?: string; file?: File };

type Props = {
  entry?: {
    id: string;
    date: string;
    title: string;
    body: string;
    photos: { mediaId: string; src: string }[];
  };
};

const FIELD =
  "border-primary/75 bg-card rounded-[14px] px-3 text-base md:text-base";
const BUTTON = "h-14 w-full rounded-full text-lg font-bold";

const subscribe = () => () => {};
// The phone's own date, which the server cannot know.
function localToday() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
}

class UploadError extends Error {}

async function uploadPhoto(file: File) {
  const data = new FormData();
  data.append("file", file);
  // Matches `notDiaryPhoto`, which keeps these out of the gallery.
  data.append("folder", "diary");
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

export function DiaryForm({ entry }: Props) {
  // Made here, so pressing Save again can never create a second copy.
  const [id] = useState(() => entry?.id ?? nanoid());
  const today = useSyncExternalStore(subscribe, localToday, () => "");
  const [pickedDate, setDate] = useState(entry?.date || null);
  const date = pickedDate ?? today;
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [photos, setPhotos] = useState<Photo[]>(
    () => entry?.photos.map((p) => ({ ...p, key: p.mediaId })) ?? [],
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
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

  function save(event: React.FormEvent) {
    event.preventDefault();
    run(async () => {
      const mediaIds: string[] = [];
      for (const photo of photos) {
        const mediaId = photo.mediaId ?? (await uploadPhoto(photo.file!));
        // Remembered, so a second try does not upload it again.
        setPhotos((list) =>
          list.map((p) => (p.key === photo.key ? { ...p, mediaId } : p)),
        );
        mediaIds.push(mediaId);
      }
      return saveDiaryAction({ id, date, title, body, mediaIds });
    });
  }

  function addPhotos(files: FileList | null) {
    const added = Array.from(files ?? [], (file) => ({
      key: nanoid(),
      src: URL.createObjectURL(file),
      file,
    }));
    setPhotos((list) => [...list, ...added]);
  }

  function removePhoto(photo: Photo) {
    if (photo.file) URL.revokeObjectURL(photo.src);
    setPhotos((list) => list.filter((p) => p.key !== photo.key));
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={save}>
        {/* Locked while saving, so nothing typed meanwhile is dropped. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="date" className="text-base font-bold">
              Date
            </Label>
            <Input
              id="date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="title" className="text-base font-bold">
              Title
            </Label>
            <Input
              id="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`${FIELD} h-12`}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="body" className="text-base font-bold">
              Your words
            </Label>
            <Textarea
              id="body"
              required
              rows={10}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={`${FIELD} min-h-64 py-3 leading-relaxed`}
            />
          </div>

          <label className="border-primary bg-secondary text-heading focus-within:ring-ring flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed p-4 text-center font-bold focus-within:ring-3">
            <ImagePlus className="size-8" aria-hidden="true" />
            Add pictures from camera roll (optional)
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                addPhotos(e.target.files);
                // So the same picture can be picked again after removing it.
                e.target.value = "";
              }}
            />
          </label>

          {photos.length > 0 ? (
            <>
              <ul className="grid grid-cols-2 gap-2.5 min-[600px]:grid-cols-3">
                {photos.map((photo, i) => (
                  <li key={photo.key} className="flex flex-col gap-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.src}
                      alt={`Chosen picture ${i + 1}`}
                      className="bg-secondary h-32 w-full rounded-2xl object-contain"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => removePhoto(photo)}
                      aria-label={`Remove picture ${i + 1}`}
                      className="h-11 rounded-full font-bold"
                    >
                      <X aria-hidden="true" />
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground text-sm">
                Removed pictures that were already saved stay in your photo
                library.
              </p>
            </>
          ) : null}

          {errors.length > 0 ? (
            <div
              role="alert"
              className="border-destructive text-destructive rounded-2xl border-2 p-4 font-bold"
            >
              <p>
                That did not go through. Everything you wrote is still here.
              </p>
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
          ) : null}

          <Button type="submit" className={BUTTON}>
            {pending ? "One moment..." : "Save to my diary"}
          </Button>
        </fieldset>
      </form>

      {entry ? (
        confirming ? (
          <div className="border-destructive flex flex-col gap-3 rounded-3xl border-2 p-4">
            <p className="font-bold">
              Delete this entry for good? Its pictures stay in your photo
              library.
            </p>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => deleteDiaryAction(id))}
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
        ) : (
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => setConfirming(true)}
            className="text-destructive hover:text-destructive h-12 rounded-full text-base font-bold"
          >
            Delete this entry
          </Button>
        )
      ) : null}
    </div>
  );
}
