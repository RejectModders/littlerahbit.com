import { handlers } from "@/lib/auth";
import { isAuthAddress } from "@/lib/auth-address";

import type { NextRequest } from "next/server";

// Auth.js reads the whole body before it checks anything, so a sign-in form
// (a password and a token) never needs more than this.
const MAX_BODY_BYTES = 8 * 1024;

const notFound = () => new Response("not found", { status: 404 });

export function GET(req: NextRequest) {
  return isAuthAddress(req) ? handlers.GET(req) : notFound();
}

export function POST(req: NextRequest) {
  if (!isAuthAddress(req)) return notFound();
  const length = Number(req.headers.get("content-length") ?? NaN);
  if (!(length >= 0 && length <= MAX_BODY_BYTES)) {
    return new Response("request too large", { status: 413 });
  }
  return handlers.POST(req);
}
