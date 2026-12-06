import assert from "node:assert/strict";
import { test } from "node:test";

import {
  DEVICE_COOKIE,
  DEVICE_MAX_AGE_S,
  isKnownDevice,
  makeDeviceToken,
} from "./known-device";

const secret = "a-test-secret-that-is-long-enough-to-use";
const now = 1_800_000_000_000;

test("a device token is only good for the same secret and password", () => {
  const account = { id: "admin-1", passwordVersion: 3 };
  const token = makeDeviceToken(account, secret, now);
  const cookie = `other=1; ${DEVICE_COOKIE}=${token}`;
  assert.equal(isKnownDevice(cookie, account, secret, now), true);
  // Changing the password, the account or the secret invalidates it.
  const newer = { ...account, passwordVersion: 4 };
  assert.equal(isKnownDevice(cookie, newer, secret, now), false);
  const other = { ...account, id: "admin-2" };
  assert.equal(isKnownDevice(cookie, other, secret, now), false);
  assert.equal(isKnownDevice(cookie, account, `${secret}x`, now), false);
  // So does waiting it out, tampering, or sending nothing.
  const later = now + (DEVICE_MAX_AGE_S + 1) * 1000;
  assert.equal(isKnownDevice(cookie, account, secret, later), false);
  const [expires, mac] = token.split(".");
  const forged = `${DEVICE_COOKIE}=${Number(expires) + 99}.${mac}`;
  assert.equal(isKnownDevice(forged, account, secret, now), false);
  assert.equal(isKnownDevice(null, account, secret, now), false);
  assert.equal(
    isKnownDevice(`${DEVICE_COOKIE}=junk`, account, secret, now),
    false,
  );
  assert.equal(isKnownDevice(cookie, undefined, secret, now), false);
  assert.equal(isKnownDevice(cookie, account, "", now), false);
});
