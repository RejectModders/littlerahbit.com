import { decode, encode } from "next-auth/jwt";

export const DEVICE_COOKIE = "lr-device";
export const DEVICE_MAX_AGE_S = 90 * 24 * 60 * 60;

export type Account = { id: string; passwordVersion: number };

// An Auth.js token under its own salt, so a session token cannot stand in for
// it. It names the account and its password version, so changing the password
// invalidates every device. It proves a past sign-in, nothing more.
export const makeDeviceToken = (
  account: Account,
  secret = process.env.AUTH_SECRET ?? "",
  maxAge = DEVICE_MAX_AGE_S,
) =>
  encode({
    token: { id: account.id, v: account.passwordVersion },
    secret,
    salt: DEVICE_COOKIE,
    maxAge,
  });

/** The arguments for cookies().set that remember this browser. */
export const deviceCookie = async (account: Account) =>
  [
    DEVICE_COOKIE,
    await makeDeviceToken(account),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/auth",
      maxAge: DEVICE_MAX_AGE_S,
    },
  ] as const;

/** True when the Cookie header carries a valid, unexpired device token. */
export async function isKnownDevice(
  cookieHeader: string | null,
  account: Account | undefined,
  secret = process.env.AUTH_SECRET ?? "",
) {
  if (!cookieHeader || !account || !secret) return false;
  const found = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${DEVICE_COOKIE}=`));
  const token = found?.slice(DEVICE_COOKIE.length + 1);
  if (!token) return false;
  try {
    const payload = await decode({ token, secret, salt: DEVICE_COOKIE });
    return payload?.id === account.id && payload?.v === account.passwordVersion;
  } catch {
    return false;
  }
}
