// The pulse (worker/pulse.ts) and the cache of Claude's answers (worker/claude.ts). KV is the in-memory store the dev
// server uses, or a stub that fails; Anthropic is a stub. No key is real.
import { describe, expect, it } from "vitest";
import { cacheKey, handleClaude, SITE_MODELS } from "../../worker/claude";
import { Counter, empty, handlePulse, isoWeek, memoryKV, merge, newest, parseWeek, PLACE_IDS, readCount, topPlaces, type KV } from "../../worker/pulse";

const SITE = "https://stowaway.example";
const NOW = new Date("2026-12-09T12:00:00Z");

/** waitUntil that remembers the work, so a test can wait for it */
function later() {
  const work: Promise<unknown>[] = [];
  return { waitUntil: (w: Promise<unknown>) => void work.push(w), done: () => Promise.all(work) };
}

const broken: KV = {
  get: async () => {
    throw new Error("KV is down");
  },
  put: async () => {
    throw new Error("KV is down");
  },
};

describe("the pulse's week", () => {
  it("is the ISO 8601 week, in UTC", () => {
    expect(isoWeek(NOW)).toBe("2026-W50");
    expect(isoWeek(new Date("2026-01-01T00:00:00Z"))).toBe("2026-W01"); // a Thursday
    expect(isoWeek(new Date("2027-01-01T00:00:00Z"))).toBe("2026-W53"); // 2026 has 53 weeks
    expect(isoWeek(new Date("2024-12-30T00:00:00Z"))).toBe("2025-W01"); // a Monday in the next year's first week
    expect(isoWeek(new Date("2021-01-03T23:59:59Z"))).toBe("2020-W53"); // a Sunday still in the last year's
    expect(isoWeek(new Date("2026-12-14T00:00:00Z"))).toBe("2026-W51"); // weeks start on Monday
  });
});

describe("what a visitor may send", () => {
  it("is a place id from the graph, in exactly {kind, place}", () => {
    expect(PLACE_IDS.size).toBe(267);
    expect(readCount('{"kind":"list","place":80}')).toBe(80);
    expect(readCount('{"place":3925,"kind":"list"}')).toBe(3925);
    for (const bad of [
      '{"kind":"list","place":0}',
      '{"kind":"list","place":17}',
      '{"kind":"list","place":9999}',
      '{"kind":"list","place":80.5}',
      '{"kind":"list","place":"80"}',
      '{"kind":"List","place":80}',
      '{"kind":"answer","place":80}',
      '{"kind":"list"}',
      '{"kind":"list","place":80,"ua":"Mozilla"}',
      "[80]",
      "null",
      "80",
      "not json",
      "",
    ]) expect(readCount(bad), bad).toBeNull();
  });
});

describe("the weekly counts", () => {
  it("merge what KV holds, what the isolate last wrote and the batch", () => {
    const batch = { lists: 2, places: { "80": 2 }, answers: 1, cached: 1 };
    expect(merge(null, null, batch)).toEqual(batch);
    const stored = { lists: 10, places: { "80": 4, "1": 6 }, answers: 3, cached: 0 };
    expect(merge(stored, null, batch)).toEqual({ lists: 12, places: { "80": 6, "1": 6 }, answers: 4, cached: 1 });
    // a stale read can't undo what this isolate wrote: the larger of each count is kept
    const known = { lists: 12, places: { "80": 6, "1": 6 }, answers: 4, cached: 1 };
    expect(merge(stored, known, empty())).toEqual(known);
    expect(newest({ lists: 1, places: { "5": 3 }, answers: 9, cached: 2 }, { lists: 4, places: { "5": 1, "6": 1 }, answers: 0, cached: 0 })).toEqual({
      lists: 4,
      places: { "5": 3, "6": 1 },
      answers: 9,
      cached: 2,
    });
  });

  it("read back defensively", () => {
    expect(parseWeek(null)).toBeNull();
    expect(parseWeek("garbage")).toBeNull();
    expect(parseWeek('{"lists":-3,"places":{"80":2,"9999":5,"1":"x"},"answers":2.7,"cached":"1"}')).toEqual({ lists: 0, places: { "80": 2 }, answers: 2, cached: 0 });
  });

  it("show the five places opened most, a tie to the lower id", () => {
    expect(topPlaces({ "9": 1, "80": 7, "3": 4, "12": 4, "200": 9, "45": 2, "7": 0 })).toEqual([
      { id: 200, n: 9 },
      { id: 80, n: 7 },
      { id: 3, n: 4 },
      { id: 12, n: 4 },
      { id: 45, n: 2 },
    ]);
    expect(topPlaces({})).toEqual([]);
  });

  it("are batched in the isolate and written once", async () => {
    const kv = memoryKV();
    const writes: string[] = [];
    const counted: KV = { get: (k) => kv.get(k), put: (k, v, o) => (writes.push(k), kv.put(k, v, o)) };
    const c = new Counter(0);
    const l = later();
    c.add(counted, { lists: 1, places: { "80": 1 } }, l.waitUntil, NOW);
    c.add(counted, { lists: 1, places: { "1": 1 } }, l.waitUntil, NOW);
    c.add(counted, { answers: 1, cached: 1 }, l.waitUntil, NOW);
    await l.done();
    expect(writes).toEqual(["pulse:2026-W50"]);
    expect(JSON.parse((await kv.get("pulse:2026-W50"))!)).toEqual({ lists: 2, places: { "80": 1, "1": 1 }, answers: 1, cached: 1 });
    expect(await c.read(kv, NOW)).toEqual({ week: "2026-W50", lists: 2, places: [{ id: 1, n: 1 }, { id: 80, n: 1 }], answers: 1, cached: 1 });
  });

  it("are kept for later when KV refuses a write", async () => {
    const c = new Counter(0);
    const l = later();
    c.add(broken, { lists: 1, places: { "80": 1 } }, l.waitUntil, NOW);
    await l.done();
    const kv = memoryKV();
    await c.flush(kv); // the next batch carries the refused one
    expect(JSON.parse((await kv.get("pulse:2026-W50"))!)).toMatchObject({ lists: 1, places: { "80": 1 } });
  });
});

describe("the pulse route", () => {
  const count = (body: unknown, headers: Record<string, string> = { origin: SITE }) =>
    new Request(`${SITE}/api/pulse`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

  it("answers zeros for this week when KV is missing or fails, never an error", async () => {
    for (const env of [{}, { PULSE: broken }]) {
      const res = await handlePulse(new Request(`${SITE}/api/pulse`), env, { counter: new Counter(0) });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("public, max-age=60");
      expect(await res.json()).toEqual({ week: isoWeek(), lists: 0, places: [], answers: 0, cached: 0 });
    }
  });

  it("counts an opened list from this site, and refuses anything else", async () => {
    const kv = memoryKV();
    const c = new Counter(0);
    const l = later();
    const o = { counter: c, waitUntil: l.waitUntil };
    expect((await handlePulse(count({ kind: "list", place: 80 }), { PULSE: kv }, o)).status).toBe(204);
    expect((await handlePulse(count({ kind: "list", place: 80 }, {}), { PULSE: kv }, o)).status).toBe(403);
    expect((await handlePulse(count({ kind: "list", place: 80 }, { origin: "https://elsewhere.example" }), { PULSE: kv }, o)).status).toBe(403);
    expect((await handlePulse(count({ kind: "list", place: 9999 }), { PULSE: kv }, o)).status).toBe(400);
    expect((await handlePulse(count({ kind: "list", place: 80, pad: "x".repeat(300) }), { PULSE: kv }, o)).status).toBe(413);
    expect((await handlePulse(new Request(`${SITE}/api/pulse`, { method: "PUT" }), { PULSE: kv }, o)).status).toBe(405);
    expect((await handlePulse(count({ kind: "list", place: 1 }), { PULSE: kv }, { ...o, allow: async () => false })).status).toBe(429);
    await l.done();
    const res = await handlePulse(new Request(`${SITE}/api/pulse`), { PULSE: kv }, { counter: new Counter(0) });
    expect(await res.json()).toMatchObject({ lists: 1, places: [{ id: 80, n: 1 }] });
  });
});

describe("the cache of Claude's answers", () => {
  const env = (PULSE?: KV) => ({ ANTHROPIC_API_KEY: "test-site-key", PULSE });
  const ask = (text: string) =>
    new Request(`${SITE}/api/claude`, { method: "POST", headers: { "content-type": "application/json", origin: SITE }, body: JSON.stringify({ model: SITE_MODELS[0], messages: [{ role: "user", content: text }] }) });
  function anthropic(status = 200, stop = "end_turn") {
    let calls = 0;
    const fetch = (async () => {
      calls++;
      return new Response(JSON.stringify({ content: [{ type: "text", text: "ok" }], stop_reason: stop }), { status, headers: { "content-type": "application/json" } });
    }) as unknown as typeof globalThis.fetch;
    return { fetch, calls: () => calls };
  }

  it("is keyed by the SHA-256 of the exact body sent to Anthropic", async () => {
    const a = await cacheKey('{"model":"claude-sonnet-5-5","messages":[{"role":"user","content":"hi"}]}');
    expect(a).toMatch(/^answer:[0-9a-f]{64}$/);
    expect(await cacheKey('{"model":"claude-sonnet-5-5","messages":[{"role":"user","content":"hi"}]}')).toBe(a);
    expect(await cacheKey('{"model":"claude-haiku-5-5","messages":[{"role":"user","content":"hi"}]}')).not.toBe(a);
    expect(await cacheKey('{"model":"claude-sonnet-5-5","messages":[{"role":"user","content":"hi!"}]}')).not.toBe(a);
  });

  it("answers a repeat at once, without Anthropic or the rate limits, and counts both answers", async () => {
    const kv = memoryKV();
    const api = anthropic();
    const l = later();
    const counts: { answers: number; cached: number }[] = [];
    let charged = 0;
    const o = { fetch: api.fetch, waitUntil: l.waitUntil, count: (c: { answers: number; cached: number }) => void counts.push(c), allow: async () => (charged++, true) };
    const first = await handleClaude(ask("What should India watch for?"), env(kv), o);
    expect(first.status).toBe(200);
    expect(first.headers.get("x-stowaway-cache")).toBe("miss");
    await l.done();
    const again = await handleClaude(ask("What should India watch for?"), env(kv), { ...o, allow: async () => false });
    expect(again.status).toBe(200);
    expect(again.headers.get("x-stowaway-cache")).toBe("hit");
    expect(await again.json()).toMatchObject({ stop_reason: "end_turn" });
    expect(api.calls()).toBe(1);
    expect(charged).toBe(1);
    expect(counts).toEqual([{ answers: 1, cached: 0 }, { answers: 1, cached: 1 }]);
    // another question is another key
    expect((await handleClaude(ask("What should Spain watch for?"), env(kv), o)).headers.get("x-stowaway-cache")).toBe("miss");
    expect(api.calls()).toBe(2);
  });

  it("keeps only successful replies, counts only finished answers, and works without KV", async () => {
    const kv = memoryKV();
    const l = later();
    const counts: unknown[] = [];
    const failing = anthropic(500);
    expect((await handleClaude(ask("q"), env(kv), { fetch: failing.fetch, waitUntil: l.waitUntil })).status).toBe(502);
    await l.done();
    const ok = anthropic();
    expect((await handleClaude(ask("q"), env(kv), { fetch: ok.fetch, waitUntil: l.waitUntil })).headers.get("x-stowaway-cache")).toBe("miss");
    const tools = anthropic(200, "tool_use");
    await handleClaude(ask("a tool turn"), env(kv), { fetch: tools.fetch, count: (c) => void counts.push(c) });
    expect(counts).toEqual([]);
    const none = anthropic();
    expect((await handleClaude(ask("q"), env(), { fetch: none.fetch })).status).toBe(200);
    expect((await handleClaude(ask("q"), env(broken), { fetch: none.fetch })).status).toBe(200);
    expect(none.calls()).toBe(2);
  });
});
