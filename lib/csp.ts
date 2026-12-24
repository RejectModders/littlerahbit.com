/**
 * The browser's rules for what a page may load. Inline scripts run only with
 * the page's own nonce; without one, no inline script runs at all.
 */
export function contentSecurityPolicy(nonce?: string) {
  const scripts = ["'self'"];
  if (nonce) scripts.push(`'nonce-${nonce}'`);
  // Development needs eval, for error overlays.
  if (process.env.NODE_ENV === "development") scripts.push("'unsafe-eval'");

  return [
    "default-src 'self'",
    `script-src ${scripts.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    // blob: shows a chosen picture before it is uploaded.
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
