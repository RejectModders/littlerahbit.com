import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// API routes check the session themselves. Keeping them out of the proxy also
// avoids its 10 MB request body limit, which would cut off large uploads.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname === "/admin/login") {
    return NextResponse.next();
  }

  // Detect HTTPS from the actual request headers, not NODE_ENV.
  const proto =
    req.headers.get("x-forwarded-proto") ??
    req.nextUrl.protocol.replace(":", "");

  const token = await getToken({
    req,
    secret: process.env.AUTH_SECRET,
    secureCookie: proto === "https",
  });

  if (token) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/admin/login", req.nextUrl);
  loginUrl.searchParams.set("callbackUrl", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*"],
};
