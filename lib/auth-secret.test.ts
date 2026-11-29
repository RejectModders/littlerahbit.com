import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { authSecretProblem } from "./auth-secret";

test("refuses a missing, example or short sign-in secret", () => {
  const example = /^AUTH_SECRET="(.+)"$/m.exec(
    readFileSync(".env.example", "utf8"),
  )![1];
  for (const bad of [undefined, "", example, "x".repeat(31)]) {
    assert.ok(authSecretProblem(bad), String(bad));
  }
  assert.equal(authSecretProblem("x".repeat(32)), null);
});
