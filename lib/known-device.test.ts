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
  const token = makeDeviceToken(3, secret, now);
  const cookie = `other=1; ${DEVICE_COOKIE}=${token}`;
  assert.equal(isKnownDevice(cookie, 3, secret, now), true);
  // Changing the password, or the secret, invalidates it.
  assert.equal(isKnownDevice(cookie, 4, secret, now), false);
  assert.equal(isKnownDevice(cookie, 3, `${secret}x`, now), false);
  // So does waiting it out, tampering, or sending nothing.
  const later = now + (DEVICE_MAX_AGE_S + 1) * 1000;
  assert.equal(isKnownDevice(cookie, 3, secret, later), false);
  const [expires, mac] = token.split(".");
  const forged = `${DEVICE_COOKIE}=${Number(expires) + 99}.${mac}`;
  assert.equal(isKnownDevice(forged, 3, secret, now), false);
  assert.equal(isKnownDevice(null, 3, secret, now), false);
  assert.equal(isKnownDevice(`${DEVICE_COOKIE}=junk`, 3, secret, now), false);
  assert.equal(isKnownDevice(cookie, undefined, secret, now), false);
  assert.equal(isKnownDevice(cookie, 3, "", now), false);
});
