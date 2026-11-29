import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { sessionIsCurrent } from "@/lib/password";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

const SIGN_IN_WINDOW_MS = 15 * 60_000;
const allowAddress = createRateLimiter(10, SIGN_IN_WINDOW_MS);
const allowEmail = createRateLimiter(30, SIGN_IN_WINDOW_MS);

// Compared against when the email is unknown, so both cases take the same time.
let decoyHash: Promise<string> | undefined;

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
  email: z.string().email(),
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
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (raw, request) => {
        if (!allowAddress(clientIp(request.headers))) return null;

        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        if (!allowEmail(email)) return null;

        const found = await db.query.users.findFirst({
          where: eq(users.email, email),
        });
        const ok = await bcrypt.compare(
          parsed.data.password,
          found?.passwordHash ??
            (await (decoyHash ??= bcrypt.hash(crypto.randomUUID(), 12))),
        );
        if (!ok || !found?.passwordHash) return null;

        return {
          id: found.id,
          email: found.email,
          name: found.name,
          role: found.role,
          passwordVersion: found.passwordVersion,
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
