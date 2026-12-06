import assert from "node:assert/strict";
import { test } from "node:test";

import { clientIp, createRateLimiter } from "./rate-limit";

test("blocks after the limit and opens again after the window", () => {
  const allow = createRateLimiter(2, 1000);

  assert.equal(allow("a", 0), true);
  assert.equal(allow("a", 10), true);
  assert.equal(allow("a", 20), false);
  assert.equal(allow("b", 20), true);
  assert.equal(allow("a", 1005), true);
});

test("ignores addresses the visitor typed into the header", () => {
  const headers = new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" });

  assert.equal(clientIp(headers), "2.2.2.2");
  assert.equal(clientIp(new Headers()), "local");
});

test("counts a whole IPv6 /64 as one address", () => {
  const ip = (value: string) =>
    clientIp(new Headers({ "x-forwarded-for": value }));

  assert.equal(ip("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), "2001:db8:1:2");
  assert.equal(ip("2001:DB8:1:2::9"), "2001:db8:1:2");
  assert.equal(ip("2001:db8::1"), "2001:db8:0:0");
  assert.equal(ip("::1"), "0:0:0:0");
  assert.equal(ip("::ffff:1.2.3.4"), "::ffff:1.2.3.4");
  assert.equal(ip("9.9.9.9"), "9.9.9.9");
});
