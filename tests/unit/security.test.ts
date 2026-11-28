import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { assertSafeUrl, isAllowedHost, isPrivateAddress } from "../../src/lib/monitor-core";
import { MAX_REDIRECTS, pinnedLookup, safeFetchText, type FetchHop } from "../../src/lib/safe-fetch";
import { KeyedSerializer, RateLimiter, failureDelayMs, pickClientIp } from "../../src/lib/rate-limit";
import { demoAccountAllowed, demoSeedPassword, shouldSeedDemo } from "../../src/lib/demo-accounts";

// ── #5 SSRF: private and reserved ranges ──

test("isPrivateAddress blocks private, reserved and special IPv4 ranges", () => {
  for (const ip of ["0.0.0.0", "10.1.2.3", "100.64.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.0.0.8", "192.0.2.1", "192.168.1.1", "198.18.0.1", "198.19.255.255", "198.51.100.7", "203.0.113.9", "224.0.0.1", "239.255.255.250", "240.0.0.1", "255.255.255.255"]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.15.255.255", "172.32.0.1", "198.20.0.1", "193.170.0.1"]) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
});

test("isPrivateAddress blocks private IPv6, IPv4-mapped, NAT64, 6to4 and Teredo", () => {
  for (const ip of ["::", "::1", "0:0:0:0:0:0:0:1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:192.168.0.1", "::ffff:172.16.5.4", "::ffff:169.254.169.254", "::ffff:7f00:1", "::127.0.0.1", "64:ff9b::a00:1", "64:ff9b::8.8.8.8", "64:ff9b:1::1", "2002:c0a8:101::1", "2001:0:4136::1", "2001:db8::1", "fc00::1", "fd12:3456::1", "fe80::1", "fec0::1", "ff02::1", "100::1"]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
  for (const ip of ["2a00:1450:4001:80b::200e", "2606:4700::1111", "::ffff:8.8.8.8"]) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
});

test("isPrivateAddress fails closed on malformed input", () => {
  for (const ip of ["", "localhost", "999.1.1.1", "1::2::3", "::ffff:300.1.1.1", "gggg::1"]) assert.equal(isPrivateAddress(ip), true, ip);
});

test("assertSafeUrl rejects http, IP literals and non-allow-listed hosts before any DNS lookup", async () => {
  await assert.rejects(assertSafeUrl("http://www.oesterreich.gv.at/"), /Only https/);
  await assert.rejects(assertSafeUrl("https://127.0.0.1/"), /IP addresses|allow-list/);
  await assert.rejects(assertSafeUrl("https://[::1]/"), /IP addresses|allow-list/);
  await assert.rejects(assertSafeUrl("https://evil.example/"), /allow-list/);
  await assert.rejects(assertSafeUrl("https://gv.at.evil.example/"), /allow-list/);
  assert.equal(isAllowedHost("www.oesterreich.gv.at"), true);
});

test("pinnedLookup refuses hosts that resolve to loopback (connect-time DNS check)", async () => {
  const err = await new Promise<NodeJS.ErrnoException | null>((resolve) => pinnedLookup("localhost", {}, (e) => resolve(e)));
  assert.ok(err);
  assert.match(String(err?.message), /private address/);
});

// Offline check: same rules as assertSafeUrl except the DNS lookup.
const offlineCheck = async (u: string) => {
  const url = new URL(u);
  if (url.protocol !== "https:") throw new Error("Only https:// sources can be monitored");
  if (!isAllowedHost(url.hostname)) throw new Error(`Domain ${url.hostname} is not on the official-source allow-list`);
  return url;
};

function fakeHop(responses: Record<string, { status: number; location?: string; type?: string; body?: string }>): FetchHop & { calls: string[] } {
  const calls: string[] = [];
  const hop = (async (url: URL) => {
    calls.push(url.toString());
    const r = responses[url.toString()];
    if (!r) throw new Error(`unexpected request ${url}`);
    return { status: r.status, location: r.location ?? null, contentType: r.type ?? "text/html; charset=utf-8", discard: () => undefined, body: async () => Buffer.from(r.body ?? "") };
  }) as unknown as FetchHop & { calls: string[] };
  hop.calls = calls;
  return hop;
}

test("safeFetchText re-validates every redirect hop (no http, no foreign domains)", async () => {
  const toHttp = fakeHop({ "https://www.aau.at/a": { status: 302, location: "http://www.aau.at/b" } });
  await assert.rejects(safeFetchText("https://www.aau.at/a", {}, { hop: toHttp, check: offlineCheck }), /Only https/);

  const toMetadata = fakeHop({ "https://www.aau.at/a": { status: 301, location: "https://169.254.169.254/latest/meta-data" } });
  await assert.rejects(safeFetchText("https://www.aau.at/a", {}, { hop: toMetadata, check: offlineCheck }), /allow-list/);
  assert.equal(toMetadata.calls.length, 1, "the internal address is never requested");

  const ok = fakeHop({
    "https://www.aau.at/a": { status: 302, location: "/b" },
    "https://www.aau.at/b": { status: 200, body: "<main>hello</main>" },
  });
  const res = await safeFetchText("https://www.aau.at/a", {}, { hop: ok, check: offlineCheck });
  assert.equal(res.url, "https://www.aau.at/b");
  assert.equal(res.text, "<main>hello</main>");
});

test(`safeFetchText follows at most ${MAX_REDIRECTS} redirects`, async () => {
  const chain = (n: number) => {
    const r: Record<string, { status: number; location?: string; body?: string }> = {};
    for (let i = 0; i < n; i++) r[`https://www.aau.at/${i}`] = { status: 302, location: `https://www.aau.at/${i + 1}` };
    r[`https://www.aau.at/${n}`] = { status: 200, body: "done" };
    return fakeHop(r);
  };
  assert.equal((await safeFetchText("https://www.aau.at/0", {}, { hop: chain(MAX_REDIRECTS), check: offlineCheck })).text, "done");
  await assert.rejects(safeFetchText("https://www.aau.at/0", {}, { hop: chain(MAX_REDIRECTS + 1), check: offlineCheck }), /Too many redirects/);
});

test("safeFetchText rejects error statuses and non-text content", async () => {
  await assert.rejects(safeFetchText("https://www.aau.at/x", {}, { hop: fakeHop({ "https://www.aau.at/x": { status: 500 } }), check: offlineCheck }), /HTTP 500/);
  await assert.rejects(
    safeFetchText("https://www.aau.at/x", {}, { hop: fakeHop({ "https://www.aau.at/x": { status: 200, type: "application/octet-stream" } }), check: offlineCheck }),
    /Unsupported content type/,
  );
});

// ── #3 rate limiter ──

test("RateLimiter counts only recorded hits, expires windows and prunes old keys", () => {
  let now = 1_000_000;
  const rl = new RateLimiter(() => now);
  assert.equal(rl.check("k", 2), true);
  rl.hit("k", 1000);
  rl.hit("k", 1000);
  assert.equal(rl.check("k", 2), false);
  assert.equal(rl.check("other", 2), true, "keys are independent");
  now += 1001;
  assert.equal(rl.check("k", 2), true, "window expired");
  for (let i = 0; i < 100; i++) rl.hit(`ip:${i}`, 500);
  now += 600;
  rl.prune();
  assert.equal(rl.size, 0, "expired entries are pruned");
  assert.equal(rl.consume("c", 1, 1000), true);
  assert.equal(rl.consume("c", 1, 1000), false);
  rl.reset("c");
  assert.equal(rl.consume("c", 1, 1000), true);
});

test("pickClientIp ignores client-controlled X-Forwarded-For entries", () => {
  assert.equal(pickClientIp("1.2.3.4", 0), null, "no trusted proxy: header not trusted");
  assert.equal(pickClientIp(null, 1), null);
  assert.equal(pickClientIp("6.6.6.6, 9.9.9.9", 1), "9.9.9.9", "spoofed leftmost entry is ignored");
  assert.equal(pickClientIp("6.6.6.6, 9.9.9.9, 10.0.0.2", 2), "9.9.9.9");
  assert.equal(pickClientIp("9.9.9.9", 2), null, "fewer entries than trusted hops");
  assert.equal(pickClientIp("1.2.3.4", Number("abc")), null);
});

test("RateLimiter reservations can be released and failures slow down progressively", () => {
  const rl = new RateLimiter(() => 0);
  assert.equal(rl.consume("r", 1, 1000), true);
  assert.equal(rl.consume("r", 1, 1000), false, "a concurrent second attempt is refused while the first is reserved");
  rl.release("r");
  rl.release("r");
  assert.equal(rl.count("r"), 0);
  assert.equal(failureDelayMs(0), 0);
  assert.equal(failureDelayMs(5), 0);
  assert.equal(failureDelayMs(6), 500);
  assert.equal(failureDelayMs(100), 5000);
});

test("KeyedSerializer runs attempts for one key one at a time and bounds the queue", async () => {
  const q = new KeyedSerializer();
  let running = 0;
  let maxRunning = 0;
  const work = () => q.run("e", 3, async () => {
    running++;
    maxRunning = Math.max(maxRunning, running);
    await new Promise((r) => setTimeout(r, 5));
    running--;
    return 1;
  });
  const results = await Promise.all([work(), work(), work(), work()]);
  assert.equal(maxRunning, 1, "never concurrent");
  assert.equal(results.filter((r) => r.ok).length, 3);
  assert.equal(results.filter((r) => !r.ok).length, 1, "fourth attempt refused while three are queued");
  assert.equal(q.pending("e"), 0);
  const other = await q.run("other", 1, async () => 2);
  assert.deepEqual(other, { ok: true, value: 2 });
});

// ── #1 demo accounts ──

test("demo accounts may sign in only in demo mode", () => {
  assert.equal(demoAccountAllowed(true, true), true);
  assert.equal(demoAccountAllowed(true, false), false);
  assert.equal(demoAccountAllowed(false, false), true);
  assert.equal(demoAccountAllowed(false, true), true);
  // The demo admin also needs DEMO_ADMIN_LOGIN; real admins are never affected.
  assert.equal(demoAccountAllowed(true, true, "ADMIN", false), false);
  assert.equal(demoAccountAllowed(true, true, "ADMIN", true), true);
  assert.equal(demoAccountAllowed(true, true, "STUDENT", false), true);
  assert.equal(demoAccountAllowed(false, false, "ADMIN", false), true);
});

test("seed creates demo accounts only with DEMO_MODE=true and never with a default password", () => {
  assert.equal(shouldSeedDemo({ DEMO_MODE: "true" }), true);
  assert.equal(shouldSeedDemo({ DEMO_MODE: "false" }), false);
  assert.equal(shouldSeedDemo({}), false);
  assert.equal(shouldSeedDemo({ DEMO_MODE: "TRUE" }), false);
  const a = demoSeedPassword({});
  const b = demoSeedPassword({ SEED_DEMO_PASSWORD: "   " });
  assert.equal(a.generated, true, "no password set: a random one, never a fixed default");
  assert.ok(a.password.length >= 32 && a.password !== b.password);
  assert.throws(() => demoSeedPassword({ SEED_DEMO_PASSWORD: "short" }), /at least 10/);
  assert.deepEqual(demoSeedPassword({ SEED_DEMO_PASSWORD: "a-long-demo-pass" }), { password: "a-long-demo-pass", generated: false });
  const seed = readFileSync(path.join("prisma", "seed.ts"), "utf8");
  assert.doesNotMatch(seed, /demo-austriastart/, "no hard-coded fallback password in the seed");
});

// ── #2 admin pages check the role themselves ──

test("every /admin page calls requireAdmin() itself (layouts do not re-run on navigation)", () => {
  const pages: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name === "page.tsx") pages.push(p);
    }
  };
  walk(path.join("src", "app", "admin"));
  assert.ok(pages.length >= 8, `found ${pages.length} admin pages`);
  for (const p of pages) assert.match(readFileSync(p, "utf8"), /await requireAdmin\(\)/, p);
});
