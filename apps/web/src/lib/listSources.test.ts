// queries/list_sources.cypher: each place's contribution to a list adds up to the list's own scores, the
// order is by contribution, and the browser graph gives the same answer as the store (parity.test.ts).
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initSync, RelateDb } from "@relate/relate-wasm";
import { QUERIES, loadCore, loadRoutes, type Core, type Exec, type RoutesFile } from "../engine/graph";
import { fewRecords, shares, sourceRoutes, type ListSourceRow } from "./listSources";

const row = (id: number, contribution: number, species = 1, moves = 5): ListSourceRow => ({ id, name: `P${id}`, lat: 0, lon: 0, contribution, species, moves, q: 0.1 });

describe("listSources helpers", () => {
  it("marks routes resting on fewer than 3 observed moves", () => {
    expect(fewRecords(2)).toBe(true);
    expect(fewRecords(3)).toBe(false);
  });
  it("draws contribution as the strength and drops empty sources", () => {
    expect(sourceRoutes([row(1, 2), row(2, 0)]).map((r) => [r.from, r.q])).toEqual([[1, 2]]);
  });
  it("shares add to one", () => {
    const s = shares([row(1, 3), row(2, 1)]);
    expect(s.get(1)).toBeCloseTo(0.75);
    expect([...s.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });
});

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const pub = `${root}apps/web/public/graph/`;
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;
let exec: Exec;
const run = (q: string, p: Record<string, unknown>) => {
  const r = exec(q, p);
  expect(r.error).toBeNull();
  return r.rows as Record<string, number>[];
};

describe("list_sources.cypher", () => {
  beforeAll(() => {
    initSync({ module: readFileSync(`${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm`) });
    const db = new RelateDb();
    exec = (q, p) => JSON.parse(db.execute(q, p ? JSON.stringify(p) : null));
    const core = readJson<Core>(`${pub}core.json`);
    loadCore(exec, core);
    loadRoutes(exec, readJson<RoutesFile>(`${pub}routes-2000.json`), core.groups);
  });

  it("sums, over sources, to -ln(1 - score) summed over the listed species", () => {
    const limit = 30;
    const wl = run(QUERIES.watchlist, { place: 91, asOf: 2000, limit: 200, group: null, fine: null }) as unknown as { score: number; spread: number; possiblyNative: boolean }[];
    const top = wl.filter((r) => !r.possiblyNative).slice(0, limit);
    const expected = top.reduce((s, r) => s - Math.log(1 - (r.score - 1e-6 * r.spread)), 0);
    const src = run(QUERIES.list_sources, { place: 91, asOf: 2000, limit, group: null });
    expect(src.length).toBeGreaterThan(0);
    expect(src.reduce((s, r) => s + r.contribution, 0)).toBeCloseTo(expected, 6);
    const c = src.map((r) => r.contribution);
    expect(c).toEqual([...c].sort((a, b) => b - a));
  });
});
