// shortcut: counts live in memory, so they reset on restart and only cover one
// server process. Move them to the database if the site ever runs more than one.
export function createRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  let lastSweep = 0;

  return function allow(key: string, now = Date.now()): boolean {
    // Keys come from requests, so drop stale ones, at most once a minute.
    if (now - lastSweep >= 60_000) {
      lastSweep = now;
      for (const [k, times] of hits) {
        if (now - times[times.length - 1]! >= windowMs) hits.delete(k);
      }
    }
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    const ok = recent.length < max;
    if (ok) recent.push(now);
    hits.set(key, recent);
    return ok;
  };
}

// One IPv6 customer owns a whole /64, so count that, not each address in it.
function v6Prefix(ip: string) {
  const [head = "", tail = ""] = ip.split("::");
  const front = head ? head.split(":") : [];
  const back = tail ? tail.split(":") : [];
  const gap = ip.includes("::")
    ? Math.max(0, 8 - front.length - back.length)
    : 0;
  const groups = [...front, ...Array<string>(gap).fill("0"), ...back];
  return groups
    .slice(0, 4)
    .map((g) => g.toLowerCase().replace(/^0+(?=.)/, ""))
    .join(":");
}

// The reverse proxy appends the real address, so only the last entry is trusted.
export function clientIp(headers: Headers): string {
  const ip = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!ip) return "local";
  return ip.includes(":") && !ip.includes(".") ? v6Prefix(ip) : ip;
}
