import assert from "node:assert/strict";
import { test } from "node:test";

import { safeRedirectPath } from "./safe-redirect";

test("keeps paths on this site", () => {
  assert.equal(safeRedirectPath("/admin/media?page=2"), "/admin/media?page=2");
});

test("refuses anything that leaves the site", () => {
  for (const value of [
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/.//evil.example",
    "//[",
    "javascript:alert(1)",
  ]) {
    assert.equal(safeRedirectPath(value), "/admin", String(value));
  }
});
