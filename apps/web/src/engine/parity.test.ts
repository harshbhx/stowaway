// Parity: the graph the browser rebuilds from the export answers exactly like data/stowaway.rl.
// Expected rows come from tests/fixtures/expected.json, written by the Python pipeline
// (pipeline/tests/make_fixtures.py) from the .rl store with the same .cypher files.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initSync, RelateDb } from "@relate/relate-wasm";
import { QUERIES, loadCore, loadRoutes, loadGenome, loadSeen, stats, type Core, type Exec, type RoutesFile, type GenomeFile, type SeenFile, isReadOnly } from "./graph";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const pub = `${root}apps/web/public/graph/`;
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;

let exec: Exec;
let loadMs = 0;
const expected = readJson<{ cases: { name: string; query: string; params: Record<string, unknown>; ids: number[]; values?: number[]; valueColumn?: string }[] }>(
  `${root}tests/fixtures/expected.json`,
);

beforeAll(() => {
  initSync({ module: readFileSync(`${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm`) });
  const db = new RelateDb();
  exec = (q, p) => JSON.parse(db.execute(q, p ? JSON.stringify(p) : null));
  const core = readJson<Core>(`${pub}core.json`);
  const t0 = performance.now();
  loadCore(exec, core);
  for (const T of [1990, 2000, 2023]) loadRoutes(exec, readJson<RoutesFile>(`${pub}routes-${T}.json`), core.groups);
  loadGenome(exec, readJson<GenomeFile>(`${pub}genome.json`));
  loadMs = performance.now() - t0;
  loadSeen(exec, readJson<SeenFile>(`${pub}seen.json`));
});

describe("browser graph", () => {
  it("has the same counts as the store's export", () => {
    const core = readJson<Core>(`${pub}core.json`);
    const s = stats(exec);
    const places = core.regions.length;
    const subs = new Set(core.regions.map((r) => r[2])).size;
    const capsules = core.capsules.length;
    expect(s.nodes).toBe(places + subs + core.taxa.length + 1 + capsules + 1); // + Meta, + GBIF Evidence
    console.log(`loaded in ${loadMs.toFixed(0)} ms: ${s.nodes} nodes, ${s.relationships} relationships`);
  });

  for (const c of expected.cases) {
    it(`${c.name} matches data/stowaway.rl`, () => {
      const r = exec(QUERIES[c.query as keyof typeof QUERIES], c.params);
      expect(r.error).toBeNull();
      const ids = (r.rows as { id: number }[]).map((x) => x.id);
      expect(ids).toEqual(c.ids);
      if (c.values && c.valueColumn) expect((r.rows as Record<string, number>[]).map((x) => x[c.valueColumn!])).toEqual(c.values);
    });
  }

  it("what-if leaves no hypothetical sighting behind", () => {
    const before = stats(exec).relationships;
    const r = exec(QUERIES.whatif, { taxon: expected.cases[0].ids[0], at: 21, place: 91, asOf: 2000, limit: 10 });
    expect(r.error).toBeNull();
    expect(stats(exec).relationships).toBe(before);
  });

  it("the watch list never reads GBIF evidence", () => {
    // the registered model must not see present-day data: the query text has no SEEN_IN in it
    for (const q of [QUERIES.watchlist, QUERIES.size_rule, QUERIES.neighbour_rule, QUERIES.where_next]) expect(q).not.toMatch(/SEEN_IN|Evidence/);
  });

  it("console refuses writes", () => {
    expect(isReadOnly("MATCH (n) RETURN n LIMIT 5")).toBe(true);
    expect(isReadOnly("MATCH (n) DETACH DELETE n")).toBe(false);
    expect(isReadOnly("MATCH (n {name: 'CREATE'}) RETURN n")).toBe(true);
  });
});
