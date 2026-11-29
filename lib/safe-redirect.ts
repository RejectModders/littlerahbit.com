const BASE = "http://site.invalid";

// Only paths on this site are followed after sign-in.
export function safeRedirectPath(
  value: string | null,
  fallback = "/admin",
): string {
  if (!value?.startsWith("/") || !URL.canParse(value, BASE)) return fallback;
  const url = new URL(value, BASE);
  const path = url.pathname + url.search + url.hash;
  return url.origin === BASE && !path.startsWith("//") ? path : fallback;
}
