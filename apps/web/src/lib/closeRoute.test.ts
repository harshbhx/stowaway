// The close-route what-if (queries/close_route.cypher): its answer's shape, that "before" is the watch list,
// that "after" is what the watch list says with the route removed, and that the graph is unchanged afterwards.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { initSync, RelateDb } from "@relate/relate-wasm";
import { QUERIES, loadCore, loadRoutes, type Core, type Exec, type RoutesFile } from "../engine/graph";
import type { CloseRouteRow } from "../engine/types";
import { compare } from "./closeRoute";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const pub = `${root}apps/web/public/graph/`;
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;

const PLACE = 91; // United Kingdom
const YEAR = 2000;
const LIMIT = 60;
const WL = { place: PLACE, asOf: YEAR, limit: LIMIT, group: null, fine: null };

let exec: Exec;
let from = 0;
const rows = <R,>(q: string, p?: Record<string, unknown>) => {
  const r = exec(q, p ?? null);
  expect(r.error).toBeNull();
  return r.rows as R[];
};
const routeState = () => rows<{ g: string; q: number }>("MATCH (a:Region)-[rt:ROUTE {asOf: $T}]->(b:Region) RETURN a.id * 1000 + b.id AS k, rt.group AS g, rt.q AS q ORDER BY k, g", { T: YEAR });

beforeAll(() => {
  initSync({ module: readFileSync(`${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm`) });
  const db = new RelateDb();
  exec = (q, p) => JSON.parse(db.execute(q, p ? JSON.stringify(p) : null));
  const core = readJson<Core>(`${pub}core.json`);
  loadCore(exec, core);
  loadRoutes(exec, readJson<RoutesFile>(`${pub}routes-${YEAR}.json`), core.groups);
  // the strongest route into the UK that was learned from at least 3 species
  from = rows<{ id: number }>("MATCH (a:Region)-[rt:ROUTE {asOf: $T}]->(b:Region {id: $p}) WHERE rt.eligible >= 3 RETURN a.id AS id ORDER BY rt.q DESC LIMIT 1", { T: YEAR, p: PLACE })[0].id;
}, 120_000);

describe("close_route", () => {
  it("returns one row: the routes closed and restored, the list before and the list after", () => {
    const [r] = rows<CloseRouteRow>(QUERIES.close_route, { from, ...WL });
    expect(Object.keys(r).sort()).toEqual(["after", "before", "closed", "restored"]);
    expect(r.closed).toBeGreaterThan(0);
    expect(r.restored).toBe(r.closed);
    expect(r.before).toHaveLength(LIMIT);
    expect(Object.keys(r.before[0]).sort()).toEqual(["common", "group", "id", "name", "possiblyNative", "score"]);
  });

  it("before is the watch list, exactly", () => {
    const [r] = rows<CloseRouteRow>(QUERIES.close_route, { from, ...WL });
    const wl = rows<{ id: number; score: number }>(QUERIES.watchlist, WL);
    expect(r.before.map((x) => x.id)).toEqual(wl.map((x) => x.id));
    expect(r.before.map((x) => x.score)).toEqual(wl.map((x) => x.score));
  });

  it("after is the watch list with the route removed, worked out here", () => {
    const [r] = rows<CloseRouteRow>(QUERIES.close_route, { from, ...WL });
    const saved = rows<{ g: string; q: number; m: number; e: number }>("MATCH (a:Region {id: $f})-[rt:ROUTE {asOf: $T}]->(b:Region {id: $p}) RETURN rt.group AS g, rt.q AS q, rt.moved AS m, rt.eligible AS e", { f: from, T: YEAR, p: PLACE });
    expect(saved).toHaveLength(r.closed);
    rows("MATCH (a:Region {id: $f})-[rt:ROUTE {asOf: $T}]->(b:Region {id: $p}) DELETE rt", { f: from, T: YEAR, p: PLACE });
    const wl = rows<{ id: number; score: number }>(QUERIES.watchlist, WL);
    for (const s of saved) rows("MATCH (a:Region {id: $f}), (b:Region {id: $p}) CREATE (a)-[:ROUTE {asOf: $T, group: $g, q: $q, moved: $m, eligible: $e}]->(b)", { f: from, T: YEAR, p: PLACE, g: s.g, q: s.q, m: s.m, e: s.e });
    expect(r.after.map((x) => x.id)).toEqual(wl.map((x) => x.id));
    r.after.forEach((x, i) => expect(x.score).toBeCloseTo(wl[i].score, 9));
    // that route was carrying something: the list changed
    expect(r.after.map((x) => x.id)).not.toEqual(r.before.map((x) => x.id));
  });

  it("leaves the graph exactly as it was", () => {
    const before = routeState();
    const rels = rows<{ n: number }>("MATCH ()-[r]->() RETURN count(r) AS n")[0].n;
    rows(QUERIES.close_route, { from, ...WL });
    expect(routeState()).toEqual(before);
    expect(rows<{ n: number }>("MATCH ()-[r]->() RETURN count(r) AS n")[0].n).toBe(rels);
    expect(rows<{ n: number }>("MATCH ()-[rt:ROUTE {asOf: $T}]->() WHERE rt.q = 0 RETURN count(rt) AS n", { T: YEAR })[0].n).toBe(0);
  });

  it("a route that was not learned closes nothing", () => {
    const r = exec(QUERIES.close_route, { from: 999999, ...WL });
    expect(r.error).toBeNull();
    expect(r.rows).toEqual([]);
  });

  it("compare() reports who dropped, who moved up and who moved down", () => {
    const [r] = rows<CloseRouteRow>(QUERIES.close_route, { from, ...WL });
    const c = compare(r, 10);
    for (const d of c.dropped) expect(d.after).toBeNull();
    for (const u of c.up) expect(u.after!).toBeLessThan(u.before ?? 11);
    for (const d of c.down) expect(d.after!).toBeGreaterThan(d.before!);
    expect(c.dropped.length + c.unchanged + c.down.length + c.up.filter((u) => u.before !== null).length).toBe(c.rows.filter((x) => x.before !== null).length);
    console.log(`UK, ${YEAR}, route from place ${from}: closed ${c.closed}; out ${c.dropped.map((x) => `${x.name} (was ${x.before})`).join(", ") || "none"}; up ${c.up.slice(0, 3).map((x) => `${x.name} ${x.before ?? "new"} to ${x.after}`).join(", ")}`);
  });
});
