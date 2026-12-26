/**
 * The browser's rules for what a page may load. Inline scripts and styles work
 * only with the page's own nonce, and a style attribute in the HTML never does.
 * Over https, http links to files are fetched over https too; over plain http
 * (a computer at home, say) that would stop the page's own files from loading.
 */
export function contentSecurityPolicy(nonce?: string, https = false) {
  const own = nonce ? `'self' 'nonce-${nonce}'` : "'self'";
  // Development needs eval and inline styles, for error overlays.
  const development = process.env.NODE_ENV === "development";

  return [
    "default-src 'self'",
    `script-src ${own}${development ? " 'unsafe-eval'" : ""}`,
    `style-src ${development ? "'self' 'unsafe-inline'" : own}`,
    // blob: shows a chosen picture before it is uploaded.
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
