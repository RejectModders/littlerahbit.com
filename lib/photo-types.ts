// Shared by the server and the file pickers, so keep Node imports out.
export const PHOTO_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

// Leaving HEIC out makes an iPhone hand over a JPEG instead.
export const PHOTO_ACCEPT = Object.keys(PHOTO_TYPES).join(",");

export const REFUSED_PHOTO =
  "That file type is not supported. Use a JPEG, PNG, WebP, GIF or AVIF picture.";

// Album names cannot contain a slash, so no album can ever be these folders.
export const PROFILE_FOLDER = "/profiles";
export const WISHLIST_FOLDER = "/wishlist";

// Pictures uploaded for one page. They have no album and stay out of the gallery.
export const OWN_FOLDERS = {
  diary: "Diary",
  [PROFILE_FOLDER]: "Profile",
  [WISHLIST_FOLDER]: "Wishlist",
};

export const ownFolder = (
  folder: unknown,
): folder is keyof typeof OWN_FOLDERS =>
  typeof folder === "string" && Object.hasOwn(OWN_FOLDERS, folder);

/** A stored picture in the shape the picture viewer takes. */
export const viewerPhoto = (
  media: {
    altText: string | null;
    caption: string | null;
    width: number;
    height: number;
    variants: { thumb: string; md: string; lg: string };
  },
  alt: string,
) => ({
  src: media.variants.lg,
  preview: media.variants.md,
  thumb: media.variants.thumb,
  alt: media.altText ?? media.caption ?? alt,
  width: media.width,
  height: media.height,
  caption: media.caption ?? undefined,
});
