// The arrivals test (src/eval/arrivals/): the grader, the blinding and the cutoff, the leak scanner, and a dry run
// end to end with the scripted fake model, scanning every prompt, tool description, tool call and tool result for a
// real species name, place name or GBIF key. No network and no key.
import { beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Message } from "../model";
import { blindData, CUTOFF, makeCodeBook, readCore, readRoutes } from "./blind";
import { bootstrapCI, gradePicks, pairedDiffCI, per100, picksOf, truthFor, type Truth } from "./grade";
import { ALL_ARMS, questionFor, systemFor, toolsFor } from "./harness";
import { flatTables, queryArrivalTable } from "./flat";
import { findLeaks, nameIndex, type NameIndex } from "./leak";
import { main } from "./main";
import { shuffleRoutes } from "../placebo";
import type { Core } from "../../engine/graph";

const webDir = fileURLToPath(new URL("../../../", import.meta.url));
const graphDir = join(webDir, "public", "graph");

describe("grading", () => {
  const truth: Truth = {
    arrived: new Map([["P100", new Set(["S11111", "S22222", "S33333"])]]),
    present: new Map([["P100", new Set(["S44444"])]]),
  };
  const known = (c: string) => ["S11111", "S22222", "S33333", "S44444", "S55555"].includes(c);

  it("reads species codes from the ANSWER line in order, each once, ignoring anything else", () => {
    expect(picksOf("S11111; s22222, S11111 (insect); S123456; P100; S55555.")).toEqual(["S11111", "S22222", "S55555"]);
    expect(picksOf(null)).toEqual([]);
    expect(picksOf("I don't know")).toEqual([]);
  });

  it("counts hits, unknown codes and species already there, within the first n picks", () => {
    const g = gradePicks(["S44444", "S11111", "S99999", "S55555", "S22222", "S33333"], "P100", truth, known, 5);
    expect(g).toEqual({ given: 6, picks: 5, hits: 2, hits20: 2, unknown: 1, already: 1, hit_ranks: [2, 5] });
  });

  it("only counts hits in the first 20 picks for hits20", () => {
    const picks = [...Array.from({ length: 20 }, (_, i) => `S6${String(i).padStart(4, "0")}`), "S11111"];
    const g = gradePicks(picks, "P100", truth, () => true, 100);
    expect(g.hits).toBe(1);
    expect(g.hits20).toBe(0);
  });

  it("keeps the denominator at n per place, so a short list is not rewarded", () => {
    expect(per100([1, 0], 100)).toBe(0.5);
    expect(per100([2], 20)).toBe(10);
    expect(per100([], 100)).toBe(0);
  });

  it("gives a deterministic bootstrap interval around the pooled value", () => {
    const hits = [0, 1, 2, 3, 10, 5, 4, 0, 0, 7];
    const [lo, hi] = bootstrapCI(hits, 100);
    expect(bootstrapCI(hits, 100)).toEqual([lo, hi]);
    expect(lo).toBeLessThan(per100(hits, 100));
    expect(hi).toBeGreaterThan(per100(hits, 100));
    expect(bootstrapCI([3, 3, 3], 100)).toEqual([3, 3]);
  });

  it("pairs places for a difference between arms", () => {
    const d = pairedDiffCI([5, 6, 7, 8], [1, 2, 3, 4], 100);
    expect(d.diff).toBe(4);
    expect(d.ci95).toEqual([4, 4]);
    expect(() => pairedDiffCI([1], [1, 2], 100)).toThrow();
  });
});

describe("the blinded data", () => {
  let core: Core;
  beforeAll(() => {
    core = readCore(graphDir);
  });

  it("codes every species and place with a record up to 2000, deterministically and out of order", () => {
    const a = makeCodeBook(core);
    const b = makeCodeBook(core);
    expect([...a.speciesCode]).toEqual([...b.speciesCode]);
    expect([...a.placeCode]).toEqual([...b.placeCode]);
    for (const c of a.speciesCode.values()) expect(c).toMatch(/^S[1-9]\d{4}$/);
    for (const c of a.placeCode.values()) expect(c).toMatch(/^P[1-9]\d{2}$/);
    // the dataset's ids are alphabetical: codes must not follow them
    const idxs = [...a.speciesCode.keys()];
    const byCode = [...idxs].sort((x, y) => (a.speciesCode.get(x)! < a.speciesCode.get(y)! ? -1 : 1));
    let inOrder = 0;
    for (let i = 1; i < byCode.length; i++) if (byCode[i] > byCode[i - 1]) inOrder++;
    expect(inOrder / byCode.length).toBeGreaterThan(0.45);
    expect(inOrder / byCode.length).toBeLessThan(0.55);
    // species and places first recorded after 2000 get no code
    const later = core.taxa.findIndex((_, i) => core.records.every(([t, , y]) => t !== i || y > CUTOFF));
    if (later >= 0) expect(a.speciesCode.has(later)).toBe(false);
  });

  it("holds no record after 2000 and no field but codes, groups, continents and sub-regions", () => {
    const book = makeCodeBook(core);
    const d = blindData(core, readRoutes(graphDir), book);
    expect(Math.max(...d.records.map((r) => r[2]))).toBeLessThanOrEqual(CUTOFF);
    expect(d.records.length).toBe(core.records.filter((r) => r[2] <= CUTOFF).length);
    expect(Object.keys(d.places[0]).sort()).toEqual(["code", "continent", "subregion"]);
    expect(Object.keys(d.species[0]).sort()).toEqual(["code", "group"]);
    expect(Object.keys(d.routes[0]).sort()).toEqual(["eligible", "from", "group", "moved", "q", "to"]);
    const t = flatTables(d);
    expect(Object.keys(t.first_records[0]).sort()).toEqual(["continent", "group", "place", "species", "subregion", "year"]);
    expect(queryArrivalTable(t, { table: "first_records", where: [{ column: "year", op: "gt", value: CUTOFF }] })).toMatchObject({ total_rows: 0 });
  });

  it("refuses routes learned for another year", () => {
    const book = makeCodeBook(core);
    expect(() => blindData(core, readRoutes(graphDir, 2010), book)).toThrow(/not 2000/);
  });

  it("gives the placebo the same codes and records with the routes moved", () => {
    const book = makeCodeBook(core);
    const routes = readRoutes(graphDir);
    const real = blindData(core, routes, book);
    const fake = blindData(core, shuffleRoutes(routes, core.regions.length), book);
    expect(fake.records).toEqual(real.records);
    const key = (r: { from: string; to: string; group: string }) => `${r.from}>${r.to}:${r.group}`;
    const realKeys = new Set(real.routes.map(key));
    expect(fake.routes.filter((r) => realKeys.has(key(r))).length / fake.routes.length).toBeLessThan(0.3);
  });
});

describe("the leak scanner", () => {
  let names: NameIndex;
  let core: Core;
  beforeAll(() => {
    core = readCore(graphDir);
    names = nameIndex(core, ["Antarctica", "Europe", "Pacific"]);
  });

  it("finds real species, common and place names and GBIF keys", () => {
    expect(findLeaks("maybe Harmonia axyridis?", names).join()).toMatch(/Harmonia axyridis/);
    expect(findLeaks("the ASIAN TIGER MOSQUITO", names).join()).toMatch(/tiger mosquito/i);
    expect(findLeaks('{"place":"Japan"}', names).join()).toMatch(/Japan/);
    const key = core.taxa.find((t) => t[5] && t[5].length >= 7)![5];
    expect(findLeaks(`{"gbif":${key}}`, names)).toContain(`GBIF key ${key}`);
  });

  it("passes codes, decimals, numbers and the labels the model may see", () => {
    expect(findLeaks('{"species":"S12345","place":"P123","q":0.1234567,"score":0.0513990000005,"n":71334}', names)).toEqual([]);
    expect(findLeaks("Place P123 is in Antarctica (world sub-region: Pacific). Europe.", names)).toEqual([]);
  });

  it("finds nothing in any arm's system prompt, tool descriptions or any question", () => {
    const book = makeCodeBook(core);
    const d = blindData(core, readRoutes(graphDir), book);
    const labels = [...new Set(d.places.flatMap((p) => [p.subregion, p.continent])), ...core.groups];
    const idx = nameIndex(core, labels);
    const t = flatTables(d);
    for (const arm of ALL_ARMS) {
      expect(findLeaks(systemFor(arm), idx)).toEqual([]);
      expect(findLeaks(JSON.stringify(toolsFor(arm, t)), idx)).toEqual([]);
    }
    for (const p of d.places) {
      const q = questionFor(p);
      expect(findLeaks(`${q.question} ${q.format}`, idx)).toEqual([]);
    }
  });
});

describe("a dry run, end to end", () => {
  it("never sends a real name or GBIF key, and grades the oracle exactly", async () => {
    const core = readCore(graphDir);
    const book = makeCodeBook(core);
    const d = blindData(core, readRoutes(graphDir), book);
    const labels = [...new Set(d.places.flatMap((p) => [p.subregion, p.continent])), ...core.groups];
    const idx = nameIndex(core, labels);
    const seen: Message[][] = [];
    const log: string[] = [];
    const out = mkdtempSync(join(tmpdir(), "arrivals-test-"));
    // three test places: the United Kingdom, Hawaii and Taiwan (ids 91, 255, 248 in the scorecard)
    const pick = [91, 255, 248].map((id) => book.placeCode.get(core.regions.findIndex((r) => r[0] === id))!);
    const code = await main({
      webDir,
      dryRun: true,
      checkKey: false,
      model: "claude-sonnet-5-5",
      maxTokens: 4096,
      maxUsd: 1,
      taskCapUsd: null,
      limit: null,
      only: pick,
      arms: ["graph", "flat", "none", "placebo"],
      reps: 1,
      concurrency: 2,
      timeoutMs: 120000,
      out,
      key: undefined,
      command: "test",
      log: (l) => log.push(l),
      onMessages: (m) => seen.push(m),
    });
    expect(code, log.join("\n")).toBe(0);
    expect(log.join("\n")).toMatch(/Dry run OK/);
    expect(seen.length).toBe(12);
    let results = 0;
    for (const conv of seen) {
      for (const m of conv) {
        if (typeof m.content === "string") {
          expect(findLeaks(m.content, idx)).toEqual([]);
          continue;
        }
        for (const b of m.content) {
          if (b.type === "tool_result") results++;
          expect(findLeaks(JSON.stringify(b), idx), JSON.stringify(b).slice(0, 200)).toEqual([]);
        }
      }
    }
    // 8 graph tool calls on each of the graph and placebo arms, 2 on the flat arm, per place
    expect(results).toBe(3 * (8 + 8 + 2));
    // every tool the graph arm has was called
    const called = new Set(seen.flatMap((c) => c.flatMap((m) => (typeof m.content === "string" ? [] : m.content.filter((b) => b.type === "tool_use").map((b) => String(b.name))))));
    for (const t of toolsFor("graph", null)) expect(called.has(t.name), t.name).toBe(true);
    expect(called.has("query_table")).toBe(true);
  }, 600000);

  it("grades against the real 2001-2010 records", () => {
    const core = readCore(graphDir);
    const book = makeCodeBook(core);
    const uk = book.placeCode.get(core.regions.findIndex((r) => r[0] === 91))!;
    const t = truthFor(core, book, [uk]);
    const arrived = core.records.filter(([s, r, y]) => r === book.placeIndex.get(uk) && y >= 2001 && y <= 2010 && book.speciesCode.has(s));
    expect(t.arrived.get(uk)!.size).toBe(arrived.length);
    for (const c of t.arrived.get(uk)!) expect(t.present.get(uk)!.has(c)).toBe(false);
  });
});
