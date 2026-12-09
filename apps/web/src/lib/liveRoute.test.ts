import { describe, expect, it } from "vitest";
import { handleLive, LIVE_KEY, liveAnswer, slimLive, type Live } from "../../worker/live";
import { memoryKV } from "../../worker/pulse";

const sig = (placeName: string, rank: number, list = "overall", firstDate = "2026-03-02") => ({
  placeName, scientific: "Aedes albopictus", common: "Asian tiger mosquito", rank, list, firstDate, gbifSearch: "https://www.gbif.org/occurrence/search?taxon_key=1",
});
const full = (extra: object = {}) => ({
  ranAt: "2026-12-10T04:30:00+00:00", since: "2024-01-01", headline: { picksChecked: 100, signals: 7, alreadyPresent: 3 },
  signals: [sig("A", 9), sig("B", 1, "plants"), sig("C", 1), sig("D", 3), sig("E", 2), sig("F", 4), sig("G", 5)], history: [{ big: 1 }], ...extra,
});
const snap: Live = { available: true, source: "snapshot", ranAt: "2026-12-09T09:00:00+00:00", since: "2024-01-01", picksChecked: 12904, signals: 256, alreadyPresent: 411, best: [{ place: "X", species: "Y (Z z)", rank: 1, list: "overall", firstDate: "2026-01-01", gbif: "https://www.gbif.org/x" }] };
const kvWith = async (value: string) => { const kv = memoryKV(); await kv.put(LIVE_KEY, value); return kv; };

describe("slimLive", () => {
  it("keeps the headline and the five best-ranked signals, overall list first at a tie", () => {
    const s = slimLive(full(), "daily")!;
    expect(s.signals).toBe(7);
    expect(s.best.map((b) => b.place)).toEqual(["C", "B", "E", "D", "F"]);
    expect(s.best[0]).toMatchObject({ species: "Asian tiger mosquito (Aedes albopictus)", list: "overall" });
    expect(JSON.stringify(s)).not.toContain("history");
  });
  it("rejects anything that is not the file", () => {
    expect(slimLive(null, "daily")).toBeNull();
    expect(slimLive({ ranAt: "x", headline: {}, signals: [] }, "daily")).toBeNull();
    expect(slimLive(full({ signals: [{ rank: 1 }] }), "daily")).toBeNull();
  });
  it("drops signals whose link is not GBIF", () => {
    const s = slimLive(full({ signals: [{ ...sig("A", 1), gbifSearch: "javascript:alert(1)" }, sig("B", 2)] }), "daily")!;
    expect(s.best.map((b) => b.place)).toEqual(["B"]);
  });
});

describe("liveAnswer", () => {
  it("uses the daily value from KV", async () => {
    const a = (await liveAnswer({ kv: await kvWith(JSON.stringify(full())), snapshot: async () => snap })) as Live;
    expect(a.source).toBe("daily");
    expect(a.ranAt).toBe("2026-12-10T04:30:00+00:00");
  });
  it("falls back to the snapshot when KV is empty, missing, broken or holds something else", async () => {
    for (const kv of [memoryKV(), undefined, await kvWith("not json"), await kvWith("{}"), { get: async () => { throw new Error("kv down"); }, put: async () => {} }]) {
      const a = (await liveAnswer({ kv, snapshot: async () => snap })) as Live;
      expect(a.source).toBe("snapshot");
      expect(a.signals).toBe(256);
    }
  });
  it("says it is unavailable, not an error, when there is no snapshot either", async () => {
    expect(await liveAnswer({ snapshot: async () => { throw new Error("no asset"); } })).toEqual({ available: false });
    expect(await liveAnswer({ snapshot: async () => ({ nope: 1 }) })).toEqual({ available: false });
  });
});

describe("handleLive", () => {
  it("answers 200 with a short cache for GET, even when everything fails", async () => {
    const r = await handleLive(new Request("http://x/api/live-score"), { snapshot: async () => { throw new Error("x"); } });
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toMatch(/max-age=\d+/);
    expect(await r.json()).toEqual({ available: false });
  });
  it("answers HEAD without a body and 405 for other methods", async () => {
    expect((await handleLive(new Request("http://x/", { method: "HEAD" }), { snapshot: async () => snap })).status).toBe(200);
    expect((await handleLive(new Request("http://x/", { method: "POST", body: "{}" }), { snapshot: async () => snap })).status).toBe(405);
  });
});
