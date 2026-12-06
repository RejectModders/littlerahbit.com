import { createHmac, timingSafeEqual } from "node:crypto";

export const DEVICE_COOKIE = "lr-device";
export const DEVICE_MAX_AGE_S = 90 * 24 * 60 * 60;

// Signed with AUTH_SECRET and tied to the password version, so changing the
// password invalidates every device. It proves a past sign-in, nothing more.
const sign = (expires: number, passwordVersion: number, secret: string) =>
  createHmac("sha256", secret)
    .update(`device|${expires}|${passwordVersion}`)
    .digest("base64url");

export function makeDeviceToken(
  passwordVersion: number,
  secret = process.env.AUTH_SECRET ?? "",
  now = Date.now(),
) {
  const expires = Math.floor(now / 1000) + DEVICE_MAX_AGE_S;
  return `${expires}.${sign(expires, passwordVersion, secret)}`;
}

/** True when the Cookie header carries a valid, unexpired device token. */
export function isKnownDevice(
  cookieHeader: string | null,
  passwordVersion: number | undefined,
  secret = process.env.AUTH_SECRET ?? "",
  now = Date.now(),
) {
  if (!cookieHeader || passwordVersion === undefined || !secret) return false;
  const found = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${DEVICE_COOKIE}=`));
  const [expiresText, mac] = (
    found?.slice(DEVICE_COOKIE.length + 1) ?? ""
  ).split(".");
  const expires = Number(expiresText);
  if (!mac || !Number.isInteger(expires) || expires * 1000 < now) return false;
  const want = Buffer.from(sign(expires, passwordVersion, secret));
  const got = Buffer.from(mac);
  return want.length === got.length && timingSafeEqual(want, got);
}
