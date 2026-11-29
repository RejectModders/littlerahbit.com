"use client";

import { useState } from "react";
import { Trash } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Entry = {
  id: string;
  title: string | null;
  body: string;
  kind: "paragraph" | "poem" | "caption" | "quote";
  sortOrder: number;
  publishedAt: Date | string | null;
};

type Props = {
  entry: Entry;
  sectionId: string;
  onSave: (fd: FormData) => Promise<void>;
  onDelete: (fd: FormData) => Promise<void>;
};

function toInputValue(d: Date | string | null) {
  if (!d) return "";
  const date = typeof d === "string" ? new Date(d) : d;
  if (isNaN(date.getTime())) return "";
  // Format as YYYY-MM-DD for <input type="date">
  return date.toISOString().slice(0, 10);
}

export function EntryEditor({ entry, sectionId, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-muted-foreground flex items-center gap-2 text-xs">
            <span className="bg-muted rounded px-1.5 py-0.5 font-mono lowercase">
              {entry.kind}
            </span>
            {entry.publishedAt ? (
              <>
                <span className="opacity-50">·</span>
                <time dateTime={toInputValue(entry.publishedAt)}>
                  {new Date(entry.publishedAt).toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </time>
              </>
            ) : null}
            <span className="opacity-50">·</span>
            <span>#{entry.sortOrder}</span>
          </div>
          {entry.title ? (
            <h4 className="font-heading mt-1 text-lg font-semibold">
              {entry.title}
            </h4>
          ) : null}
          <p className="text-foreground/80 mt-1 line-clamp-3 text-sm whitespace-pre-wrap">
            {entry.body}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setEditing(true)}
          >
            edit
          </Button>
          <form action={onDelete}>
            <input type="hidden" name="id" value={entry.id} />
            <input type="hidden" name="sectionId" value={sectionId} />
            <Button
              type="submit"
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              aria-label="Delete entry"
            >
              <Trash className="size-3.5" />
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <form action={onSave} className="grid gap-3">
      <input type="hidden" name="id" value={entry.id} />
      <input type="hidden" name="sectionId" value={sectionId} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor={`kind-${entry.id}`}>kind</Label>
          <select
            id={`kind-${entry.id}`}
            name="kind"
            defaultValue={entry.kind}
            className="border-input bg-input/30 rounded-md border px-3 py-1.5 text-sm"
          >
            <option value="paragraph">paragraph</option>
            <option value="poem">poem</option>
            <option value="caption">caption</option>
            <option value="quote">quote</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`sort-${entry.id}`}>order</Label>
          <Input
            id={`sort-${entry.id}`}
            name="sortOrder"
            type="number"
            defaultValue={entry.sortOrder}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`pub-${entry.id}`}>date</Label>
          <Input
            id={`pub-${entry.id}`}
            name="publishedAt"
            type="date"
            defaultValue={toInputValue(entry.publishedAt)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`title-${entry.id}`}>title</Label>
        <Input
          id={`title-${entry.id}`}
          name="title"
          defaultValue={entry.title ?? ""}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`body-${entry.id}`}>body</Label>
        <textarea
          id={`body-${entry.id}`}
          name="body"
          rows={6}
          defaultValue={entry.body}
          className="border-input bg-input/30 rounded-md border px-3 py-2 text-sm"
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          save
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setEditing(false)}
        >
          cancel
        </Button>
      </div>
    </form>
  );
}
