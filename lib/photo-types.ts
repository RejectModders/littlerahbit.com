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
