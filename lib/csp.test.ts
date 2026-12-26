import assert from "node:assert/strict";
import { test } from "node:test";

import { NextRequest } from "next/server";

import { proxy } from "../proxy";
import { contentSecurityPolicy } from "./csp";

const visit = (path: string) =>
  proxy(new NextRequest(`https://example.test${path}`));
const nonceOf = (res: Response) =>
  /script-src 'self' 'nonce-([^']+)'/.exec(
    res.headers.get("content-security-policy") ?? "",
  )?.[1];

test("each page gets its own nonce and no inline scripts without it", async () => {
  const pages = await Promise.all(["/", "/", "/admin/login"].map(visit));
  const nonces = pages.map(nonceOf);
  assert.ok(nonces.every(Boolean));
  assert.equal(new Set(nonces).size, 3);
  for (const page of pages) {
    const policy = page.headers.get("content-security-policy")!;
    assert.doesNotMatch(policy, /script-src[^;]*'unsafe-inline'/);
  }
});

test("no page takes inline styles without its own nonce", async () => {
  const page = await visit("/");
  const policy = page.headers.get("content-security-policy")!;
  assert.ok(policy.includes(`; style-src 'self' 'nonce-${nonceOf(page)}';`));
  assert.doesNotMatch(policy, /unsafe-inline/);
  assert.match(contentSecurityPolicy(), /; style-src 'self';/);
});

test("only visits over https ask for every file over https", async () => {
  const policy = async (url: string, proto?: string) => {
    const headers = proto ? { "x-forwarded-proto": proto } : undefined;
    const res = await proxy(new NextRequest(url, { headers }));
    return res.headers.get("content-security-policy")!;
  };
  const upgrade = /; upgrade-insecure-requests$/;
  assert.match(await policy("https://example.test/"), upgrade);
  assert.match(await policy("http://10.0.0.2:3000/", "https"), upgrade);
  assert.doesNotMatch(await policy("http://10.0.0.2:3000/"), upgrade);
});

test("admin pages still send strangers to the sign-in page", async () => {
  process.env.AUTH_SECRET = "x".repeat(32);
  for (const path of ["/admin", "/ADMIN/diary", "/%61dmin/diary"]) {
    const res = await visit(path);
    assert.equal(res.status, 307, path);
    assert.match(res.headers.get("location")!, /\/admin\/login\?callbackUrl=/);
  }
});
