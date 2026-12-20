// Parity: the graph the browser rebuilds from the export answers exactly like data/stowaway.rl.
// Expected rows come from tests/fixtures/expected.json, written by the Python pipeline
// (pipeline/tests/make_fixtures.py) from the .rl store with the same .cypher files.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initSync, RelateDb } from "@relate/relate-wasm";
import { QUERIES, loadCore, loadRoutes, loadGenome, loadSeen, stats, type Core, type Exec, type RoutesFile, type GenomeFile, type SeenFile, isReadOnly } from "./graph";
import routesIntoGraph from "@queries/graph/routes_into.cypher?raw";
import chainsGraph from "@queries/graph/chains.cypher?raw";
import schemaGraph from "@queries/graph/schema.cypher?raw";
import indexes from "@queries/indexes.cypher?raw";
import constraints from "@queries/constraints.cypher?raw";
import { collectGraph, type Collected } from "../ui/graph/model";
import { READ_PROCEDURES } from "./readOnly";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const pub = `${root}apps/web/public/graph/`;
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;

let exec: Exec;
let loadMs = 0;
type Row = Record<string, unknown>;
const expected = readJson<{
  cases: { name: string; query: string; params: Record<string, unknown>; ids: number[]; values?: number[]; valueColumn?: string; chains?: number[][] }[];
  graphs: { name: string; query: string; params: Record<string, unknown>; nodes: string[]; rels: string[] }[];
  schema: { indexes: Row[]; constraints: Row[]; labels: string[]; drawn: string[]; found: string[] };
}>(`${root}tests/fixtures/expected.json`);

/** The graph a result carries, keyed as make_fixtures.py keys Cursor.graph(): label and id (or name), and each
 *  relationship by its ends and type, a route with its capsule, group and strength. */
function graphKeys(c: Pick<Collected, "nodes" | "rels">): { nodes: string[]; rels: string[] } {
  const names = new Map([...c.nodes.values()].map((n) => [n.id, `${n.labels[0]}:${"id" in n.properties ? n.properties.id : n.properties.name}`]));
  const rels = [...c.rels.values()].map((r) => {
    const p = r.properties as { asOf: number; group: string; q: number };
    const how = r.type === "ROUTE" ? `{${p.asOf},${p.group},${p.q.toFixed(9)}}` : "";
    return `${names.get(r.start_node)}-${r.type}${how}->${names.get(r.end_node)}`;
  });
  const order = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return { nodes: [...names.values()].sort(order), rels: rels.sort(order) };
}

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
      // route chains are pinned whole: every place on every chain, in order, and its score
      if (c.chains) expect((r.rows as { ids: number[] }[]).map((x) => x.ids)).toEqual(c.chains);
      if (c.values && c.valueColumn) expect((r.rows as Record<string, number>[]).map((x) => (c.chains ? Number(x[c.valueColumn!].toFixed(12)) : x[c.valueColumn!]))).toEqual(c.values);
    });
  }

  it("what-if leaves no hypothetical sighting behind", () => {
    const before = stats(exec).relationships;
    const r = exec(QUERIES.whatif, { taxon: expected.cases[0].ids[0], at: 21, place: 91, asOf: 2000, limit: 10 });
    expect(r.error).toBeNull();
    expect(stats(exec).relationships).toBe(before);
  });

  it("close-route: before is the stored watch list, after is that list with the route removed, and the graph is unchanged", () => {
    // before: the fixture written from data/stowaway.rl (UK, 2000, all groups, top 30)
    const wl = expected.cases.find((c) => c.name === "UK watch list, 2000, all groups")!;
    const route = (rows: Record<string, unknown>[]) => JSON.stringify(rows);
    const into = exec("MATCH (a:Region)-[rt:ROUTE {asOf: 2000}]->(b:Region {id: 91}) WHERE rt.eligible >= 3 RETURN a.id AS id ORDER BY rt.q DESC LIMIT 1").rows as { id: number }[];
    const from = into[0].id;
    const state = () => route(exec("MATCH (a:Region)-[rt:ROUTE {asOf: 2000}]->(b:Region) RETURN a.id AS a, b.id AS b, rt.group AS g, rt.q AS q ORDER BY a, b, g").rows);
    const before = state();
    const r = exec(QUERIES.close_route, { from, place: 91, asOf: 2000, limit: 30, group: null, fine: null });
    expect(r.error).toBeNull();
    const row = r.rows[0] as { closed: number; restored: number; before: { id: number }[]; after: { id: number }[] };
    expect(row.before.map((x) => x.id)).toEqual(wl.ids);
    // after: computed here, with the same watch list query on a graph whose route has been taken out and put back
    const kept = exec("MATCH (a:Region {id: $f})-[rt:ROUTE {asOf: 2000}]->(b:Region {id: 91}) RETURN rt.group AS g, rt.q AS q, rt.moved AS m, rt.eligible AS e", { f: from }).rows as { g: string; q: number; m: number; e: number }[];
    expect(kept).toHaveLength(row.closed);
    exec("MATCH (a:Region {id: $f})-[rt:ROUTE {asOf: 2000}]->(b:Region {id: 91}) DELETE rt", { f: from });
    const without = (exec(QUERIES.watchlist, { place: 91, asOf: 2000, limit: 30, group: null, fine: null }).rows as { id: number }[]).map((x) => x.id);
    for (const k of kept) exec("MATCH (a:Region {id: $f}), (b:Region {id: 91}) CREATE (a)-[:ROUTE {asOf: 2000, group: $g, q: $q, moved: $m, eligible: $e}]->(b)", { f: from, ...k });
    expect(row.after.map((x) => x.id)).toEqual(without);
    expect(row.restored).toBe(row.closed);
    expect(state()).toBe(before);
  });

  it("route chains are real paths: 1 to 3 hops, ranked by the product of their strengths, ending in the place", () => {
    const cases = expected.cases.filter((c) => c.query === "route_chains");
    expect(cases.length).toBeGreaterThanOrEqual(3);
    for (const c of cases) {
      const t0 = performance.now();
      const r = exec(QUERIES.route_chains, c.params);
      const ms = performance.now() - t0;
      expect(r.error).toBeNull();
      console.log(`route_chains ${c.name}: ${ms.toFixed(0)} ms, ${r.rows.length} chains`);
      const rows = r.rows as { ids: number[]; qs: number[]; hops: number; score: number }[];
      expect(rows.length).toBeGreaterThan(0);
      for (const x of rows) {
        expect(x.hops).toBeGreaterThanOrEqual(1);
        expect(x.hops).toBeLessThanOrEqual(3);
        expect(x.ids).toHaveLength(x.hops + 1);
        expect(new Set(x.ids).size).toBe(x.ids.length); // never revisits a place
        expect(x.ids[x.ids.length - 1]).toBe(c.params.place);
        expect(x.score).toBeCloseTo(x.qs.reduce((a, b) => a * b, 1), 12);
      }
      for (let i = 1; i < rows.length; i++) expect(rows[i].score).toBeLessThanOrEqual(rows[i - 1].score);
    }
  });

  it("route chains use only the routes of their own capsule", () => {
    // 1990's chains must not change when 2000's routes are loaded as well: the query filters on asOf in the pattern
    const c = expected.cases.find((x) => x.name === "Route chains, Asian lady beetle into Germany, 1990")!;
    const own = (exec(QUERIES.route_chains, c.params).rows as { ids: number[] }[]).map((x) => x.ids);
    expect(own).toEqual(c.chains);
  });

  it("the watch list never reads GBIF evidence", () => {
    // the registered model must not see present-day data: the query text has no SEEN_IN in it
    for (const q of [QUERIES.watchlist, QUERIES.size_rule, QUERIES.neighbour_rule, QUERIES.where_next, QUERIES.route_chains]) expect(q).not.toMatch(/SEEN_IN|Evidence/);
  });

  it("console refuses writes", () => {
    expect(isReadOnly("MATCH (n) RETURN n LIMIT 5")).toBe(true);
    expect(isReadOnly("MATCH (n) DETACH DELETE n")).toBe(false);
    expect(isReadOnly("MATCH (n {name: 'CREATE'}) RETURN n")).toBe(true);
  });

  // readOnly.ts names the procedures it allows; Relate says which are reads. They must agree.
  it("allows exactly the procedures Relate lists as reads", () => {
    const procs = exec("SHOW PROCEDURES YIELD name, mode RETURN name, mode").rows as { name: string; mode: string }[];
    expect(procs.length).toBeGreaterThan(10);
    for (const p of procs) {
      const allowed = isReadOnly(`CALL ${p.name}()`);
      if (p.mode === "READ") expect(allowed, p.name).toBe(true);
      if (p.mode === "WRITE") expect(allowed, p.name).toBe(false);
    }
    const known = new Set(procs.map((p) => p.name.toLowerCase()));
    for (const name of READ_PROCEDURES) expect(known.has(name), name).toBe(true);
  });

  it("every query the site runs passes as a read, except the two that write and undo their write", () => {
    const writes = new Set(["whatif", "close_route"]);
    for (const [name, text] of Object.entries(QUERIES)) expect(isReadOnly(text), name).toBe(!writes.has(name));
  });
});

// The engine room's Graph tab draws what Relate's Python driver collects from the same query on data/stowaway.rl
// (Cursor.graph(): every node, relationship and path in the rows, once each). Keyed by what a reader can check.
describe("graph results", () => {
  const GRAPH: Record<string, string> = { "graph/routes_into": routesIntoGraph, "graph/chains": chainsGraph };
  for (const g of expected.graphs) {
    it(`${g.name}: the same nodes and relationships as Cursor.graph() on data/stowaway.rl`, () => {
      const r = exec(GRAPH[g.query], g.params);
      expect(r.error).toBeNull();
      const keys = graphKeys(collectGraph(r.rows));
      expect(keys.nodes).toEqual(g.nodes);
      expect(keys.rels).toEqual(g.rels);
    });
  }
});

// The schema Relate reports for the browser's graph is the store's, less what the export leaves out on purpose:
// the 7 continents (the site's queries use world regions only), and the family and order that the store's full-text
// index also searches (the export carries names only).
describe("schema", () => {
  const noContinent = (x: string) => !x.includes("Continent");
  it("SHOW INDEXES: the store's indexes, without the continents' and with names-only full-text search", () => {
    const r = exec(indexes);
    expect(r.error).toBeNull();
    const want = expected.schema.indexes
      .filter((i) => i.name !== "continent_name")
      .map((i) => (i.name === "taxon_name" ? { ...i, properties: ["name", "common"] } : i));
    expect(r.rows).toEqual(want);
    expect(r.rows.map((i) => i.type)).toEqual(expect.arrayContaining(["RANGE", "FULLTEXT", "POINT", "VECTOR"]));
  });

  it("SHOW CONSTRAINTS: the store's uniqueness constraints, without the continents'", () => {
    const r = exec(constraints);
    expect(r.error).toBeNull();
    expect(r.rows).toEqual(expected.schema.constraints.filter((c) => c.name !== "continent_name"));
  });

  it("db.schema.visualization() draws the labels and relationships a MATCH finds in the store", () => {
    const r = exec(schemaGraph);
    expect(r.error).toBeNull();
    const c = collectGraph(r.rows);
    const label = new Map([...c.nodes.values()].map((n) => [n.id, n.labels[0]]));
    expect([...label.values()].sort()).toEqual(expected.schema.labels.filter(noContinent));
    const drawn = [...c.rels.values()].map((x) => `${label.get(x.start_node)}-${x.type}->${label.get(x.end_node)}`).sort();
    expect(drawn).toEqual(expected.schema.found.filter(noContinent));
  });
});
