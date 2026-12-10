// Rebuilds data/stowaway.rl inside Relate's WebAssembly build from the exported JSON.
// Pure functions over an `exec` callback so the same code runs in the worker and in Node tests.
import watchlist from "@queries/watchlist.cypher?raw";
import reveal from "@queries/reveal.cypher?raw";
import sizeRule from "@queries/size_rule.cypher?raw";
import neighbourRule from "@queries/neighbour_rule.cypher?raw";
import routesInto from "@queries/routes_into.cypher?raw";
import searchSpecies from "@queries/search_species.cypher?raw";
import searchPlace from "@queries/search_place.cypher?raw";
import speciesPath from "@queries/species_path.cypher?raw";
import spreadsLike from "@queries/spreads_like.cypher?raw";
import nearBorder from "@queries/near_border.cypher?raw";
import whatif from "@queries/whatif.cypher?raw";
import closeRoute from "@queries/close_route.cypher?raw";
import capsuleInfo from "@queries/capsule_info.cypher?raw";
import seenIn from "@queries/seen_in.cypher?raw";
import whereNext from "@queries/where_next.cypher?raw";
import arrivalsOf from "@queries/arrivals_of.cypher?raw";
import speciesCard from "@queries/species_card.cypher?raw";
import fineGroups from "@queries/fine_groups.cypher?raw";
import hubs from "@queries/hubs.cypher?raw";
import listSources from "@queries/list_sources.cypher?raw";
import routeChains from "@queries/route_chains.cypher?raw";
import supportSet from "@queries/support_set.cypher?raw";
import type { QueryName } from "./types";

export const QUERIES: Record<QueryName, string> = {
  watchlist,
  reveal,
  size_rule: sizeRule,
  neighbour_rule: neighbourRule,
  routes_into: routesInto,
  list_sources: listSources,
  search_species: searchSpecies,
  search_place: searchPlace,
  species_path: speciesPath,
  spreads_like: spreadsLike,
  near_border: nearBorder,
  whatif,
  close_route: closeRoute,
  capsule_info: capsuleInfo,
  seen_in: seenIn,
  where_next: whereNext,
  arrivals_of: arrivalsOf,
  species_card: speciesCard,
  fine_groups: fineGroups,
  hubs,
  route_chains: routeChains,
  support_set: supportSet,
};

export interface Envelope<R = Record<string, unknown>> {
  columns: string[];
  rows: R[];
  error: string | null;
  /** present for a statement prefixed with EXPLAIN or PROFILE (engine/plan.ts reads it), with the timing keys */
  plan?: unknown;
  [key: string]: unknown;
}

export type Exec = (query: string, params?: Record<string, unknown> | null) => Envelope;

export interface Core {
  v: number;
  store: { file: string; sha256: string; source: string; doi: string; licence: string; citation: string; builtAt: string };
  capsules: { year: number; role: string; from: number; to: number; routesFrom: number; routesUntil: number }[];
  regions: [number, string, string, string, number, number, string][];
  groups: string[];
  taxaGroups: string[];
  /** [id, name, group index, taxaGroup index, English common name or "", GBIF taxon key or ""] */
  taxa: [number, string, number, number, string, string][];
  records: [number, number, number][];
}

export interface RoutesFile {
  asOf: number;
  routes: [number, number, number, number, number, number][];
}

export interface GenomeFile {
  dim: number;
  rows: [number, number[]][];
}

export interface SeenFile {
  evidence: { source: string; kind: string; url: string; fetchedAt: string; minRecords: number; citation: string } | null;
  /** [taxon index, region index, GBIF occurrence records in that place's country] */
  rows: [number, number, number][];
  /** the same, for pairs the store's synonym GBIF key missed (results/gbif-accepted.json); not loaded into the graph */
  corrected?: [number, number, number][];
  checked: number[];
  scoped: number[];
}

const BATCH = 2500;

export function must(exec: Exec, q: string, p?: Record<string, unknown>): Envelope {
  const r = exec(q, p ?? null);
  if (r.error) throw new Error(`${r.error}\n  in: ${q.slice(0, 160)}`);
  return r;
}

/** Load places, species and first records. Calls onProgress with 0..1. */
export function loadCore(exec: Exec, core: Core, onProgress: (label: string, pct: number) => void = () => {}): void {
  must(exec, "CREATE CONSTRAINT region_id FOR (r:Region) REQUIRE r.id IS UNIQUE");
  must(exec, "CREATE CONSTRAINT taxon_id FOR (t:Taxon) REQUIRE t.id IS UNIQUE");
  must(exec, "CREATE CONSTRAINT subregion_name FOR (s:Subregion) REQUIRE s.name IS UNIQUE");
  must(exec, "CREATE INDEX recorded_year FOR ()-[r:RECORDED_IN]-() ON (r.year)");
  must(exec, "CREATE INDEX route_asof FOR ()-[r:ROUTE]-() ON (r.asOf)");
  onProgress("Placing 267 places on the map", 0.02);
  const subs = [...new Set(core.regions.map((r) => r[2]))].map((s) => ({
    s,
    c: core.regions.find((r) => r[2] === s)![3],
  }));
  must(exec, "UNWIND $rows AS s CREATE (:Subregion {name: s.s, continent: s.c})", { rows: subs });
  must(
    exec,
    `UNWIND $rows AS r MATCH (s:Subregion {name: r[2]})
     CREATE (:Region {idx: r[7], id: r[0], name: r[1], subregion: r[2], continent: r[3], lat: r[4], lon: r[5], iso2: r[6],
                      location: point({latitude: r[4], longitude: r[5]})})-[:IN]->(s)`,
    { rows: core.regions.map((r, i) => [...r, i]) },
  );
  // group first records by species (records are sorted by species index)
  const recs: [number, number][][] = core.taxa.map(() => []);
  for (const [t, r, y] of core.records) recs[t].push([r, y]);
  const rows = core.taxa.map((t, i) => ({
    id: t[0],
    n: t[1],
    g: core.groups[t[2]],
    tg: core.taxaGroups[t[3]],
    c: t[4] || null,
    k: t[5] || null,
    i,
    recs: recs[i],
  }));
  for (let i = 0; i < rows.length; i += BATCH) {
    must(
      exec,
      `MATCH (r:Region) WITH r ORDER BY r.idx WITH collect(r) AS regs
       UNWIND $rows AS t
       CREATE (x:Taxon {id: t.id, idx: t.i, name: t.n, group: t.g, taxaGroup: t.tg, common: t.c, gbif: t.k})
       WITH x, t, regs UNWIND t.recs AS e
       WITH x, e, regs[e[0]] AS p
       CREATE (x)-[:RECORDED_IN {year: e[1]}]->(p)`,
      { rows: rows.slice(i, i + BATCH) },
    );
    onProgress(`Loading species and first records (${Math.min(i + BATCH, rows.length).toLocaleString()} of ${rows.length.toLocaleString()})`, 0.05 + 0.85 * ((i + BATCH) / rows.length));
  }
  onProgress("Building search indexes", 0.93);
  must(exec, "CREATE FULLTEXT INDEX taxon_name FOR (t:Taxon) ON EACH [t.name, t.common]");
  must(exec, "CREATE FULLTEXT INDEX region_name FOR (r:Region) ON EACH [r.name, r.subregion]");
  must(exec, "CREATE POINT INDEX region_location FOR (r:Region) ON (r.location)");
  must(
    exec,
    "CREATE (:Meta {sha256: $sha, source: $source, doi: $doi, licence: $licence, citation: $citation, builtAt: $builtAt})",
    { sha: core.store.sha256, ...core.store },
  );
  for (const c of core.capsules) {
    must(exec, "CREATE (:Capsule {year: $year, role: $role, windowStart: $from, windowEnd: $to, routesFrom: $routesFrom, routesUntil: $routesUntil, routesLoaded: false})", c);
  }
}

export function routesLoaded(exec: Exec, asOf: number): boolean {
  const r = must(exec, "MATCH (c:Capsule {year: $T}) RETURN c.routesLoaded AS loaded", { T: asOf });
  return Boolean(r.rows[0]?.loaded);
}

/** The statements that load a routes file, one batch each, the last marking the capsule loaded. loadRoutes runs
 *  them in a row; the worker pauses between them, so a page's question never waits behind a whole capsule. */
export function routeBatches(file: RoutesFile, groups: string[]): [string, Record<string, unknown>][] {
  const out: [string, Record<string, unknown>][] = [];
  for (let i = 0; i < file.routes.length; i += 8000) {
    out.push([
      `MATCH (r:Region) WITH r ORDER BY r.idx WITH collect(r) AS regs
       UNWIND $rows AS e
       WITH regs[e[0]] AS a, regs[e[1]] AS b, e
       CREATE (a)-[:ROUTE {asOf: $T, group: $groups[e[2]], q: e[3], moved: e[4], eligible: e[5]}]->(b)`,
      { rows: file.routes.slice(i, i + 8000), T: file.asOf, groups },
    ]);
  }
  out.push(["MATCH (c:Capsule {year: $T}) SET c.routesLoaded = true", { T: file.asOf }]);
  return out;
}

export function loadRoutes(exec: Exec, file: RoutesFile, groups: string[], onProgress: (done: number, of: number) => void = () => {}): number {
  const batches = routeBatches(file, groups);
  batches.forEach(([q, p], i) => {
    if (i < batches.length - 1) onProgress(i * 8000, file.routes.length);
    must(exec, q, p);
  });
  return file.routes.length;
}

export function genomeLoaded(exec: Exec): boolean {
  const r = must(exec, "MATCH (m:Meta) RETURN m.genome AS g");
  return Boolean(r.rows[0]?.g);
}

export function loadGenome(exec: Exec, file: GenomeFile): void {
  const rows = file.rows.map(([idx, g]) => ({ idx, g }));
  for (let i = 0; i < rows.length; i += 4000) {
    must(
      exec,
      `MATCH (t:Taxon) WITH t ORDER BY t.idx WITH collect(t) AS ts
       UNWIND $rows AS e WITH ts[e.idx] AS t, e
       SET t.genome = vector(e.g, ${file.dim}, FLOAT32)`,
      { rows: rows.slice(i, i + 4000) },
    );
  }
  must(
    exec,
    `CREATE VECTOR INDEX taxon_genome FOR (t:Taxon) ON t.genome
     OPTIONS {indexConfig: {\`vector.dimensions\`: ${file.dim}, \`vector.similarity_function\`: 'cosine'}}`,
  );
  must(exec, "MATCH (m:Meta) SET m.genome = true");
}

export function seenLoaded(exec: Exec): boolean {
  const r = must(exec, "MATCH (m:Meta) RETURN m.seen AS s");
  return Boolean(r.rows[0]?.s);
}

/** Has GBIF's evidence for this place been loaded? (A place can be loaded on its own.) */
export function seenLoadedFor(exec: Exec, place: number): boolean {
  const r = must(exec, "MATCH (r:Region {id: $id}) RETURN coalesce(r.seenLoaded, false) AS s", { id: place });
  return Boolean(r.rows[0]?.s);
}

/** GBIF evidence for Today's lists: present-day occurrence records by country. Never used for a past capsule.
    With `places`, loads only those places' rows (a few hundred each), so one country's Today list needs no
    full load; without, loads every place not loaded yet. Either way no row is ever created twice. */
export function loadSeen(exec: Exec, file: SeenFile, places?: number[]): number {
  const meta = must(exec, "MATCH (m:Meta) RETURN coalesce(m.seenBase, false) AS base").rows[0] as { base: boolean };
  if (!meta.base) {
    must(exec, "MATCH (t:Taxon) WHERE t.idx IN $idx SET t.gbifChecked = true", { idx: file.checked });
    must(exec, "MATCH (r:Region) WHERE r.idx IN $idx SET r.gbifScope = 'country'", { idx: file.scoped });
    if (file.evidence) must(exec, "CREATE (:Evidence {source: $source, kind: $kind, url: $url, fetchedAt: $fetchedAt, minRecords: $minRecords, citation: $citation})", file.evidence);
    must(exec, "MATCH (m:Meta) SET m.seenBase = true");
  }
  const regions = must(exec, "MATCH (r:Region) RETURN r.id AS id, r.idx AS idx, coalesce(r.seenLoaded, false) AS done").rows as { id: number; idx: number; done: boolean }[];
  const wanted = places ? new Set(places) : null;
  const todo = new Set(regions.filter((r) => !r.done && (!wanted || wanted.has(r.id))).map((r) => r.idx));
  const rows = file.rows.filter((e) => todo.has(e[1]));
  for (let i = 0; i < rows.length; i += 8000) {
    must(
      exec,
      `MATCH (r:Region) WITH r ORDER BY r.idx WITH collect(r) AS regs
       MATCH (t:Taxon) WITH regs, t ORDER BY t.idx WITH regs, collect(t) AS ts
       UNWIND $rows AS e
       WITH ts[e[0]] AS t, regs[e[1]] AS r, e
       CREATE (t)-[:SEEN_IN {records: e[2], source: 'GBIF'}]->(r)`,
      { rows: rows.slice(i, i + 8000) },
    );
  }
  if (todo.size) must(exec, "MATCH (r:Region) WHERE r.idx IN $idx SET r.seenLoaded = true", { idx: [...todo] });
  if (regions.every((r) => r.done || todo.has(r.idx))) must(exec, "MATCH (m:Meta) SET m.seen = true");
  return rows.length;
}

/** The graph's own size: the agent's trail (engine/trail.ts) is kept beside it and not counted. */
export function stats(exec: Exec): { nodes: number; relationships: number } {
  const n = must(exec, "MATCH (n) WHERE NOT (n:Session OR n:ToolCall OR n:Answer) RETURN count(n) AS n").rows[0] as { n: number };
  const r = must(exec, "MATCH ()-[r]->() WHERE NOT type(r) IN ['HAS_CALL', 'TOUCHED', 'ANSWERED', 'BASED_ON'] RETURN count(r) AS n").rows[0] as { n: number };
  return { nodes: n.n, relationships: r.n };
}

const WRITE = /\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|LOAD\s+CSV|CALL\s+db\.(create|drop))\b/i;

/** The console accepts read queries only; the what-if writes inside a single statement on purpose. */
export function isReadOnly(text: string): boolean {
  const stripped = text.replace(/\/\/.*$/gm, "").replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "''");
  return !WRITE.test(stripped);
}
