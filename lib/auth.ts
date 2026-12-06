import { cookies } from "next/headers";
import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";

import { db } from "@/lib/db/client";
import {
  DEVICE_COOKIE,
  DEVICE_MAX_AGE_S,
  isKnownDevice,
  makeDeviceToken,
} from "@/lib/known-device";
import {
  checkAdminPassword,
  findAdmin,
  sessionIsCurrent,
} from "@/lib/password";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

const SIGN_IN_WINDOW_MS = 15 * 60_000;
const allowAddress = createRateLimiter(10, SIGN_IN_WINDOW_MS);
// Bounds guessing spread over many addresses. A browser that has signed in
// before skips it (see below), so using it up cannot lock the owner out.
const allowOverall = createRateLimiter(100, SIGN_IN_WINDOW_MS);

declare module "next-auth" {
  interface Session extends DefaultSession {
    user: {
      id: string;
      role: "admin" | "editor";
    } & DefaultSession["user"];
  }

  interface User {
    role?: "admin" | "editor";
    passwordVersion?: number;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    role?: "admin" | "editor";
    passwordVersion?: number;
  }
}

const credentialsSchema = z.object({
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/admin/login",
  },
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        password: { label: "password", type: "password" },
      },
      authorize: async (raw, request) => {
        if (!allowAddress(clientIp(request.headers))) return null;

        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        // A browser that signed in before skips the shared limit, so strangers
        // using it up cannot lock the owner out. It still has the address limit.
        const known = isKnownDevice(
          request.headers.get("cookie"),
          (await findAdmin(db))?.passwordVersion,
        );
        if (!known && !allowOverall("all")) return null;

        const admin = await checkAdminPassword(db, parsed.data.password);
        if (!admin) return null;

        (await cookies()).set(
          DEVICE_COOKIE,
          makeDeviceToken(admin.passwordVersion),
          {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/api/auth",
            maxAge: DEVICE_MAX_AGE_S,
          },
        );

        return {
          id: admin.id,
          name: admin.name,
          role: admin.role,
          passwordVersion: admin.passwordVersion,
        };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: "admin" | "editor" }).role ?? "admin";
        token.passwordVersion = user.passwordVersion;
        return token;
      }
      // Runs on every auth() call, so no caller can skip it. Null signs out.
      const current = await sessionIsCurrent(
        db,
        token.id,
        token.passwordVersion,
      );
      return current ? token : null;
    },
    session: async ({ session, token }) => {
      if (token?.id && session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as "admin" | "editor") ?? "admin";
      }
      return session;
    },
  },
});
