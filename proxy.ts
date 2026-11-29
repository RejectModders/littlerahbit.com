import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const PROTECTED_PREFIXES = ["/admin", "/api/upload", "/api/media"];
const PUBLIC_ADMIN_PATHS = ["/admin/login"];

function isProtected(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

function isPublicAdminPath(pathname: string) {
  return PUBLIC_ADMIN_PATHS.includes(pathname);
}

function isApiPath(pathname: string) {
  return pathname.startsWith("/api/");
}

export async function proxy(req: import("next/server").NextRequest) {
  const { pathname } = req.nextUrl;

  // Auth routes are always public (they issue/refresh tokens).
  if (pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }
  if (isPublicAdminPath(pathname)) {
    return NextResponse.next();
  }
  if (!isProtected(pathname)) {
    return NextResponse.next();
  }

  // Detect HTTPS from the actual request headers, not NODE_ENV.
  const proto =
    req.headers.get("x-forwarded-proto") ??
    req.nextUrl.protocol.replace(":", "");
  const isHttps = proto === "https";

  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie: isHttps,
  });

  if (token) {
    return NextResponse.next();
  }

  // API routes get a clean 401, not a redirect to the login page.
  if (isApiPath(pathname)) {
    return new NextResponse(
      JSON.stringify({ error: "Unauthorized" }),
      { status: 401, headers: { "content-type": "application/json" } },
    );
  }

  const loginUrl = new URL("/admin/login", req.nextUrl);
  loginUrl.searchParams.set("callbackUrl", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/upload/:path*", "/api/media/:path*"],
};
