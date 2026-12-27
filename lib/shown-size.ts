/**
 * The size attributes for a picture shown at most `tallest` px high, counting a
 * frame of `frame` px in its width. With `h-auto max-w-full` they hold its
 * space while it loads, without a style attribute, which the page's rules refuse.
 */
export function shownSize(
  photo: { width: number; height: number },
  tallest: number,
  frame = 0,
) {
  const ratio = photo.width / photo.height;
  const width = Math.max(1, Math.round(tallest * ratio) - frame);
  return { width, height: Math.max(1, Math.round(width / ratio)) };
}
