import assert from "node:assert/strict";
import { test } from "node:test";

import { shownSize } from "./shown-size";

test("a picture is shown as tall as allowed, in its own shape", () => {
  const wide = { width: 1600, height: 900 };
  assert.deepEqual(shownSize(wide, 448), { width: 796, height: 448 });
  // The frame counts in the width, so the picture inside is a little smaller.
  assert.deepEqual(shownSize(wide, 512, 16), { width: 894, height: 503 });
  // A small picture grows to the same height.
  assert.deepEqual(shownSize({ width: 100, height: 100 }, 448), {
    width: 448,
    height: 448,
  });
});

test("a very thin picture still has a size", () => {
  const { width, height } = shownSize({ width: 10, height: 1920 }, 512, 16);
  assert.ok(width > 0 && height > 0);
});
