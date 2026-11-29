"use client";

import { FIELD } from "@/components/admin/form-parts";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// A slash is not allowed in an album name, so this can never be one.
const NEW_ALBUM = "/new";

export type PhotoText = {
  album: string;
  newAlbum: string | null;
  caption: string;
  description: string;
};

/** The album to send: the new name while one is being typed. */
export const albumOf = (text: PhotoText) => text.newAlbum ?? text.album;

export function PhotoFields({
  value,
  onChange,
  albums,
  noAlbum = false,
}: {
  value: PhotoText;
  onChange: (next: PhotoText) => void;
  albums: string[];
  /** Diary and profile pictures have no album and need no caption. */
  noAlbum?: boolean;
}) {
  const set = (part: Partial<PhotoText>) => onChange({ ...value, ...part });

  return (
    <>
      {noAlbum ? null : (
        <div className="flex flex-col gap-2">
          <Label htmlFor="album" className="text-base font-bold">
            Album
          </Label>
          <select
            id="album"
            value={value.newAlbum === null ? value.album : NEW_ALBUM}
            onChange={(e) =>
              set(
                e.target.value === NEW_ALBUM
                  ? { newAlbum: "" }
                  : { album: e.target.value, newAlbum: null },
              )
            }
            className={cn(FIELD, "h-12 w-full border")}
          >
            <option value="">No album</option>
            {albums.map((album) => (
              <option key={album} value={album}>
                {album}
              </option>
            ))}
            <option value={NEW_ALBUM}>New album</option>
          </select>
        </div>
      )}
      {noAlbum || value.newAlbum === null ? null : (
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-album" className="text-base font-bold">
            New album name
          </Label>
          <Input
            id="new-album"
            required
            maxLength={48}
            value={value.newAlbum}
            onChange={(e) => set({ newAlbum: e.target.value })}
            className={`${FIELD} h-12`}
          />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="caption" className="text-base font-bold">
          {noAlbum ? "Caption (optional)" : "Caption (required)"}
        </Label>
        <Input
          id="caption"
          required={!noAlbum}
          maxLength={200}
          placeholder="Say something about it"
          value={value.caption}
          onChange={(e) => set({ caption: e.target.value })}
          className={`${FIELD} h-12`}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="description" className="text-base font-bold">
          Description (optional)
        </Label>
        <Textarea
          id="description"
          rows={3}
          maxLength={2000}
          value={value.description}
          onChange={(e) => set({ description: e.target.value })}
          className={`${FIELD} py-3`}
        />
      </div>
    </>
  );
}
