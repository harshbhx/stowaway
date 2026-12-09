// The engine's answer cache: one key per question, one trip to the worker per question, and nothing kept that
// could change (writes, the trail) or that was asked before what it depends on was loaded.
import { describe, expect, it } from "vitest";
import { cacheKey, keep, ResultCache } from "./cache";
import { cacheable, Engine, type Port } from "./client";
import type { FromWorker, ToWorker } from "./types";

describe("cacheKey", () => {
  it("doesn't depend on the order of a question's parameters", () => {
    expect(cacheKey("watchlist", { place: 80, asOf: 2000, group: null })).toBe(cacheKey("watchlist", { group: null, asOf: 2000, place: 80 }));
  });
  it("tells apart names, values, nulls and nested objects", () => {
    const base = cacheKey("watchlist", { place: 80, asOf: 2000, group: null });
    expect(cacheKey("size_rule", { place: 80, asOf: 2000, group: null })).not.toBe(base);
    expect(cacheKey("watchlist", { place: 81, asOf: 2000, group: null })).not.toBe(base);
    expect(cacheKey("watchlist", { place: 80, asOf: 2000, group: "insects" })).not.toBe(base);
    expect(cacheKey("watchlist", { place: "80", asOf: 2000, group: null })).not.toBe(base);
    expect(cacheKey("x", { a: { b: 1, c: 2 } })).toBe(cacheKey("x", { a: { c: 2, b: 1 } }));
  });
  it("keeps an array's order, and ignores parameters left undefined", () => {
    expect(cacheKey("reveal", { ids: [1, 2] })).not.toBe(cacheKey("reveal", { ids: [2, 1] }));
    expect(cacheKey("x", { a: 1, b: undefined })).toBe(cacheKey("x", { a: 1 }));
  });
});

describe("ResultCache", () => {
  it("runs a question once, however many ask at the same time", async () => {
    const c = new ResultCache<number>();
    let runs = 0;
    const run = () => new Promise<number>((go) => setTimeout(() => go(++runs), 5));
    const [a, b] = await Promise.all([c.get("k", run), c.get("k", run)]);
    expect([a, b, runs]).toEqual([1, 1, 1]);
    expect(await c.get("k", run)).toBe(1);
    expect(runs).toBe(1);
  });
  it("lets a kept answer be read without asking, once it has arrived", async () => {
    const c = new ResultCache<string>();
    let done!: (v: string) => void;
    const p = c.get("k", () => new Promise((go) => (done = go)));
    expect(c.peek("k")).toBeUndefined();
    done("yes");
    await p;
    expect(c.peek("k")).toBe("yes");
    expect(c.peek("other")).toBeUndefined();
  });
  it("drops a failed answer, so the next ask tries again", async () => {
    const c = new ResultCache<number>();
    let runs = 0;
    await expect(c.get("k", async () => { runs++; throw new Error("no"); })).rejects.toThrow("no");
    expect(c.has("k")).toBe(false);
    expect(await c.get("k", async () => ++runs)).toBe(2);
  });
  it("forgets the least recently used answer past its size", async () => {
    const c = new ResultCache<string>(2);
    await c.get("a", async () => "a");
    await c.get("b", async () => "b");
    await c.get("a", async () => "again"); // a is used again, so b is now the oldest
    await c.get("c", async () => "c");
    expect([c.peek("a"), c.peek("b"), c.peek("c")]).toEqual(["a", undefined, "c"]);
  });
  it("keep() uses an answer computed ahead of time, seeded while it is being asked, and can check it live", async () => {
    let runs = 0;
    const k = keep("list", async (n: number) => (runs++, `live ${n}`), {
      before: async (n) => {
        await new Promise((go) => setTimeout(go, 5));
        if (n === 1) k.seed(n, "seeded 1");
      },
    });
    expect(await k.get(1)).toBe("seeded 1");
    expect(k.seeded(1)).toBe(true);
    expect(k.seedsUsed()).toEqual([1]);
    expect(await k.get(2)).toBe("live 2");
    expect(runs).toBe(1);
    expect(await k.live(1)).toBe("live 1");
    k.replace(1, "live 1");
    expect(k.peek(1)).toBe("live 1");
    expect(k.seeded(1)).toBe(false);
    // a seed never overrides an answer already asked live
    k.seed(2, "seeded 2");
    expect(k.peek(2)).toBe("live 2");
  });

  it("keep() keeps a function's answers by argument", async () => {
    let runs = 0;
    const k = keep("double", async (n: { x: number }) => (runs++, n.x * 2));
    expect(await k.get({ x: 2 })).toBe(4);
    expect(await k.get({ x: 2 })).toBe(4);
    expect(k.peek({ x: 2 })).toBe(4);
    expect(k.peek({ x: 3 })).toBeUndefined();
    expect(runs).toBe(1);
  });
});

/** A stand-in worker that answers every message on the next turn and counts what it was sent. */
function fakeWorker() {
  const sent: ToWorker[] = [];
  const port: Port = {
    onmessage: null,
    postMessage(m: ToWorker) {
      sent.push(m);
      const result =
        m.type === "query" ? { name: m.name, query: "", params: m.params, rows: [{ n: sent.length }], columns: ["n"], ms: 1 }
        : m.type === "cypher" || m.type === "trail_read" ? { name: "x", query: "", params: {}, rows: [], columns: [], ms: 1 }
        : m.type === "routes" ? 0
        : m.type === "init" ? { sha256: "x", storage: "memory" }
        : m.type === "trail" ? {}
        : true;
      setTimeout(() => port.onmessage?.({ data: { id: m.id, type: "ok", result } as FromWorker } as MessageEvent<FromWorker>), 1);
    },
  };
  const count = (type: ToWorker["type"]) => sent.filter((m) => m.type === type).length;
  return { port, sent, count };
}

describe("the engine's cache", () => {
  it("asks the worker once for the same question, and once for two asked at the same time", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    const [a, b] = await Promise.all([e.query("fine_groups", {}), e.query("fine_groups", {})]);
    const c = await e.query("fine_groups", {});
    expect(w.count("query")).toBe(1);
    expect(a).toBe(b);
    expect(c).toBe(a);
    expect(e.peek("fine_groups", {})).toBe(a);
  });

  it("never keeps the what-if, which writes to the graph", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    const params = { taxon: 1, at: 2, place: 3, asOf: 2023, limit: 200 };
    await e.query("whatif", params);
    await e.query("whatif", params);
    expect(w.count("query")).toBe(2);
    expect(e.peek("whatif", params)).toBeUndefined();
    expect(cacheable("whatif", params, { routes: new Set([2023]), seen: new Set(["all"]), genome: true })).toBe(false);
  });

  it("never keeps closing a route, which takes a route out and puts it back", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    const params = { from: 67, place: 91, asOf: 2000, limit: 60, group: null, fine: null };
    await e.routes(2000);
    await e.query("close_route", params);
    await e.query("close_route", params);
    expect(w.count("query")).toBe(2);
    expect(e.peek("close_route", params)).toBeUndefined();
  });

  it("never keeps the console, the trail or a read of the trail", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    await e.cypher("MATCH (n) RETURN count(n)");
    await e.cypher("MATCH (n) RETURN count(n)");
    await e.trail({ op: "clear" });
    await e.trailRead("summary");
    await e.trailRead("summary");
    expect(w.count("cypher")).toBe(2);
    expect(w.count("trail")).toBe(1);
    expect(w.count("trail_read")).toBe(2);
  });

  it("keeps a list only once its year's routes are known to be loaded", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    const params = { place: 80, asOf: 2000, limit: 60, group: null, fine: null };
    await e.query("watchlist", params);
    await e.query("watchlist", params);
    expect(w.count("query")).toBe(2); // asked before the routes: not kept
    await e.routes(2000);
    await e.query("watchlist", params);
    await e.query("watchlist", params);
    expect(w.count("query")).toBe(3);
    // another year's routes are still not loaded
    expect(e.peek("watchlist", { ...params, asOf: 1990 })).toBeUndefined();
  });

  it("keeps the GBIF evidence for a place only once that place's evidence is loaded", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    const loaded = { routes: new Set<number>(), seen: new Set<number | "all">([67]), genome: false };
    expect(cacheable("seen_in", { place: 67, ids: [1] }, loaded)).toBe(true);
    expect(cacheable("seen_in", { place: 80, ids: [1] }, loaded)).toBe(false);
    expect(cacheable("spreads_like", { id: 1, limit: 6 }, loaded)).toBe(false);
    await e.seen(80);
    await e.query("seen_in", { place: 80, ids: [1, 2] });
    await e.query("seen_in", { place: 80, ids: [1, 2] });
    expect(w.count("query")).toBe(1);
  });

  it("loads a capsule's routes, a place's evidence and the spread profiles once each", async () => {
    const w = fakeWorker();
    const e = new Engine(() => w.port);
    await Promise.all([e.routes(1990), e.routes(1990, { quiet: true })]);
    await e.routes(1990);
    await Promise.all([e.seen(80), e.seen(80)]);
    await e.genome();
    await e.genome();
    expect([w.count("routes"), w.count("seen"), w.count("genome")]).toEqual([1, 1, 1]);
  });
});
