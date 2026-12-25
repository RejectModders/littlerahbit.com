import assert from "node:assert/strict";
import { test } from "node:test";

import { GET } from "../app/.well-known/security.txt/route";

test("security.txt is plain text with a contact and a date within a year", async () => {
  const res = GET();
  assert.match(res.headers.get("content-type")!, /^text\/plain/);
  const text = await res.text();
  assert.match(text, /^Contact: https:\/\/\S+$/m);
  const days =
    (Date.parse(/^Expires: (\S+)$/m.exec(text)![1]) - Date.now()) / 86_400_000;
  assert.ok(days > 30 && days < 365, `${days} days`);
});
