import assert from "node:assert/strict";
import { test } from "node:test";

import { isAuthAddress } from "./auth-address";

const known = (path: string, method = "GET") =>
  isAuthAddress(
    new Request(`https://example.test/api/auth/${path}`, { method }),
  );

test("signing in reaches Auth.js", () => {
  for (const path of ["providers", "csrf", "session?x=1", "signin", "error"]) {
    assert.ok(known(path), path);
  }
  assert.ok(known("callback/credentials", "POST"));
  assert.ok(known("signout", "POST"));
});

test("guesses at secret files do not", () => {
  for (const path of [
    ".env",
    ".git/config",
    "config.json",
    "session/.env",
    "callback/github",
    "signin/credentials/x",
    "sessions",
  ]) {
    assert.ok(!known(path), path);
  }
  assert.ok(!known("session", "HEAD"));
});
