import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

import { contentSecurityPolicy } from "./lib/csp";

/** Detects HTTPS from the actual request headers, not NODE_ENV. */
function isHttps(req: NextRequest) {
  const proto =
    req.headers.get("x-forwarded-proto") ??
    req.nextUrl.protocol.replace(":", "");
  return proto === "https";
}

/** Lets the request through, with a fresh nonce for the page's scripts. */
function pageResponse(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce, isHttps(req));

  // Next.js reads the nonce from this request header for its own scripts.
  const headers = new Headers(req.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);

  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  return res;
}

/** Next.js runs the proxy on the decoded address but hands over the raw one. */
function decoded(pathname: string) {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isAdmin = /^\/admin(\/|$)/i.test(decoded(pathname));
  if (!isAdmin || pathname === "/admin/login") {
    return pageResponse(req);
  }

  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie: isHttps(req),
  });

  if (token) {
    return pageResponse(req);
  }

  const loginUrl = new URL("/admin/login", req.nextUrl);
  loginUrl.searchParams.set("callbackUrl", pathname);
  return NextResponse.redirect(loginUrl);
}

// API routes check the session themselves. Keeping them out of the proxy also
// avoids its 10 MB request body limit, which would cut off large uploads.
export const config = {
  matcher: [
    "/admin/:path*",
    "/((?!api/auth/|api/upload$|_next/static/|_next/image|uploads/).*)",
  ],
};
