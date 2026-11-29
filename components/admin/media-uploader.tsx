"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ImagePlus,
  Loader2,
  Trash2,
  Upload,
  ExternalLink,
  X,
  Folder,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type UploadedMedia = {
  id: string;
  filename: string;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  altText: string | null;
  caption: string | null;
  folder: string | null;
  variants: { thumb: string; sm: string; md: string; lg: string };
  createdAt?: Date | string;
};

type Props = {
  folders?: string[];
  onUploaded?: (m: UploadedMedia) => void;
};

export function UploadDropzone({ folders = [], onUploaded }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState(false);
  const [altText, setAltText] = useState("");
  const [caption, setCaption] = useState("");
  const [folder, setFolder] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | null>(null);

  function reset() {
    setError(null);
    setSuccess(null);
  }

  function upload(file: File) {
    reset();
    setFilename(file.name);
    const fd = new FormData();
    fd.append("file", file);
    if (altText.trim()) fd.append("altText", altText.trim());
    if (caption.trim()) fd.append("caption", caption.trim());
    if (folder.trim()) fd.append("folder", folder.trim());

    startTransition(async () => {
      try {
        const res = await fetch("/api/upload", { method: "POST", body: fd });
        const data = (await res.json().catch(() => null)) as
          | { ok: true; media: UploadedMedia }
          | { error?: string }
          | null;

        if (!res.ok || !data || !("ok" in data)) {
          const errMsg =
            (data && "error" in data && data.error) ||
            (res.status === 401
              ? "You're not signed in. Refresh and try again."
              : res.status === 413
                ? "Image is too big. Max 15 MB."
                : res.status === 429
                  ? "Too many uploads. Wait a minute."
                  : `Upload failed (${res.status}). Please try again.`);
          setError(errMsg);
          return;
        }

        setSuccess(`added ${file.name}`);
        onUploaded?.(data.media);
        setFilename(null);
        setAltText("");
        setCaption("");
        // Keep the folder so the user can keep adding to it
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error
            ? `Network error: ${err.message}`
            : "Network error. Please try again.",
        );
      }
    });
  }

  return (
    <div className="border-border/60 bg-card/40 space-y-4 rounded-2xl border p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="alt">alt text</Label>
          <Input
            id="alt"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
            placeholder="short description for screen readers"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="folder">folder</Label>
          <Input
            id="folder"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="optional"
            list="folder-suggestions"
          />
          {folders.length > 0 ? (
            <datalist id="folder-suggestions">
              {folders.map((f) => (
                <option key={f} value={f} />
              ))}
            </datalist>
          ) : null}
          <p className="text-muted-foreground text-xs">
            groups photos in the gallery
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="cap">caption (optional)</Label>
        <Input
          id="cap"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="a soft line to show with it"
        />
      </div>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files?.[0];
          if (f) upload(f);
        }}
        className={[
          "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors",
          dragging
            ? "border-primary bg-primary/10"
            : "border-border/60 hover:border-primary/50",
        ].join(" ")}
      >
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
          }}
        />
        {pending ? (
          <Loader2 className="text-primary size-7 animate-spin" />
        ) : (
          <Upload className="text-primary size-7" />
        )}
        <div>
          <p className="font-heading text-lg">
            drop an image, or click to pick
          </p>
          <p className="text-muted-foreground mt-1 text-xs">
            jpeg · png · webp · gif · avif — up to 15 mb
          </p>
          {folder ? (
            <p className="text-foreground/80 mt-1 text-xs">
              → into <span className="font-medium">{folder}</span>
            </p>
          ) : null}
          {filename ? (
            <p className="text-foreground/85 mt-2 text-sm">
              uploading {filename}…
            </p>
          ) : null}
        </div>
      </label>

      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="text-primary text-sm" role="status">
          {success} ✓
        </p>
      ) : null}
    </div>
  );
}

export function MediaGrid({
  items,
  pageSize = 24,
  showDelete = true,
}: {
  items: UploadedMedia[];
  pageSize?: number;
  showDelete?: boolean;
}) {
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null); // null = all
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Distinct folder list (sorted)
  const folderSet = new Set<string>();
  for (const m of items) {
    if (m.folder) folderSet.add(m.folder);
  }
  const folderList = Array.from(folderSet).sort();

  // Group items by folder (or "—")
  const groups: { key: string; label: string; items: UploadedMedia[] }[] = [];
  const groupMap = new Map<string, UploadedMedia[]>();
  for (const m of items) {
    const key = m.folder ?? "—";
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key)!.push(m);
  }
  for (const [key, list] of groupMap) {
    groups.push({
      key,
      label: key === "—" ? "loose photos" : key,
      items: list,
    });
  }
  // Sort groups: named folders first alphabetically, then loose
  groups.sort((a, b) => {
    if (a.key === "—") return 1;
    if (b.key === "—") return -1;
    return a.label.localeCompare(b.label);
  });

  const visibleItems =
    filter === null ? items : items.filter((m) => (m.folder ?? "—") === filter);

  const totalPages = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visible = visibleItems.slice(
    safePage * pageSize,
    (safePage + 1) * pageSize,
  );

  async function handleDelete(id: string) {
    setError(null);
    setDeleting(id);
    try {
      const res = await fetch("/api/media/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json().catch(() => null)) as
        | { ok: true }
        | { error?: string }
        | null;
      if (!res.ok || !data || !("ok" in data)) {
        setError(
          (data && "error" in data && data.error) ||
            `Delete failed (${res.status})`,
        );
        return;
      }
      setConfirmingId(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setDeleting(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="border-border/60 text-muted-foreground rounded-xl border border-dashed p-10 text-center">
        <ImagePlus className="mx-auto mb-2 size-6 opacity-50" />
        <p className="text-sm">no uploads yet — drop your first photo above.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : null}

      {/* Folder filter pills */}
      {folderList.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <FilterPill
            active={filter === null}
            onClick={() => {
              setFilter(null);
              setPage(0);
            }}
          >
            all{" "}
            <span className="text-muted-foreground ml-1 text-xs">
              {items.length}
            </span>
          </FilterPill>
          {folderList.map((f) => {
            const count = items.filter((m) => m.folder === f).length;
            return (
              <FilterPill
                key={f}
                active={filter === f}
                onClick={() => {
                  setFilter(f);
                  setPage(0);
                }}
              >
                <Folder className="size-3" />
                {f}{" "}
                <span className="text-muted-foreground ml-1 text-xs">
                  {count}
                </span>
              </FilterPill>
            );
          })}
        </div>
      ) : null}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {visible.map((m) => (
          <li
            key={m.id}
            className="border-border/60 bg-card/50 group overflow-hidden rounded-xl border"
          >
            <a
              href={m.variants.lg}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-muted relative block aspect-square overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={m.variants.thumb}
                alt={m.altText ?? m.filename}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <ExternalLink className="text-foreground/80 absolute top-2 right-2 size-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
            </a>
            <div className="p-2">
              <p className="text-foreground/85 truncate text-xs font-medium">
                {m.altText || m.filename}
              </p>
              <p className="text-muted-foreground mt-0.5 flex items-center justify-between text-xs">
                <span className="truncate">
                  {m.folder ? (
                    <span className="text-primary/80">{m.folder}</span>
                  ) : (
                    "—"
                  )}{" "}
                  · {Math.round(m.bytes / 1024)}kb
                </span>
                {showDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingId(m.id)}
                    disabled={pending && deleting === m.id}
                    className="text-muted-foreground hover:text-destructive ml-2 inline-flex items-center gap-1 transition-colors"
                    aria-label="Delete photo"
                  >
                    {deleting === m.id ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Trash2 className="size-3" />
                    )}
                    delete
                  </button>
                ) : null}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <p className="text-muted-foreground">
            showing {safePage * pageSize + 1}–
            {Math.min(visibleItems.length, (safePage + 1) * pageSize)} of{" "}
            {visibleItems.length}
            {filter ? ` in ${filter}` : ""}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              ← newer
            </Button>
            <span className="text-muted-foreground">
              {safePage + 1} / {totalPages}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            >
              older →
            </Button>
          </div>
        </div>
      ) : null}

      {confirmingId ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setConfirmingId(null)}
        >
          <div
            className="bg-card border-border/60 w-full max-w-sm rounded-2xl border p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-heading text-lg">delete this photo?</p>
            <p className="text-muted-foreground mt-1 text-sm">
              this removes it from your library and from any page it&apos;s on.
              you can&apos;t undo it.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setConfirmingId(null)}
              >
                <X className="size-3.5" />
                cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={pending}
                onClick={() =>
                  startTransition(() => {
                    handleDelete(confirmingId);
                  })
                }
              >
                {pending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Trash2 className="size-3.5" />
                )}
                delete
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterPill({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-primary/40 bg-accent/40 text-foreground"
          : "border-border/40 text-muted-foreground hover:border-primary/30 hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
