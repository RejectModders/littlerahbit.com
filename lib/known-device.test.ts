import assert from "node:assert/strict";
import { test } from "node:test";

import { DEVICE_COOKIE, isKnownDevice, makeDeviceToken } from "./known-device";

const secret = "a-test-secret-that-is-long-enough-to-use";

test("a device token is only good for the same secret and account", async () => {
  const account = { id: "admin-1", passwordVersion: 3 };
  const token = await makeDeviceToken(account, secret);
  const cookie = `other=1; ${DEVICE_COOKIE}=${token}`;
  assert.equal(await isKnownDevice(cookie, account, secret), true);
  // Changing the password, the account or the secret invalidates it.
  const newer = { ...account, passwordVersion: 4 };
  assert.equal(await isKnownDevice(cookie, newer, secret), false);
  const other = { ...account, id: "admin-2" };
  assert.equal(await isKnownDevice(cookie, other, secret), false);
  assert.equal(await isKnownDevice(cookie, account, `${secret}x`), false);
  // So does waiting it out, tampering, or sending nothing.
  const old = await makeDeviceToken(account, secret, -60);
  assert.equal(
    await isKnownDevice(`${DEVICE_COOKIE}=${old}`, account, secret),
    false,
  );
  const forged = `${DEVICE_COOKIE}=${token.slice(0, -4)}AAAA`;
  assert.equal(await isKnownDevice(forged, account, secret), false);
  assert.equal(await isKnownDevice(null, account, secret), false);
  assert.equal(
    await isKnownDevice(`${DEVICE_COOKIE}=junk`, account, secret),
    false,
  );
  assert.equal(await isKnownDevice(cookie, undefined, secret), false);
  assert.equal(await isKnownDevice(cookie, account, ""), false);
});
