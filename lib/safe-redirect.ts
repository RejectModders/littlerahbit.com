const BASE = "http://site.invalid";

// Only paths on this site are followed after sign-in.
export function safeRedirectPath(
  value: string | null,
  fallback = "/admin",
): string {
  if (!value?.startsWith("/")) return fallback;
  // try/catch rather than URL.canParse, which older phones do not have.
  try {
    const url = new URL(value, BASE);
    const path = url.pathname + url.search + url.hash;
    return url.origin === BASE && !path.startsWith("//") ? path : fallback;
  } catch {
    return fallback;
  }
}
