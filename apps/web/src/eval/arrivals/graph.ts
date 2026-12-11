// The graph arm of the arrivals test: an in-memory Relate graph (the WebAssembly build the site runs) holding only
// the blinded records up to 2000 and the 2000 routes, and seven Cypher-backed tools over it. The site's own tools
// look species and places up by name and read the full graph (records to 2023, GBIF evidence), so they can't be
// used blind; these are their counterparts on the sealed, coded graph:
//   list_places, place_summary, records_in, species_records  look-ups in the records
//   routes_into                                              route_evidence: the learned routes into a place
//   likely_next                                              watch_list: queries/watchlist.cypher on the coded graph
//   run_cypher                                               read-only Cypher, as on the site
// The placebo arm gets the same tools on a graph built the same way from the shuffled routes (placebo.ts).
import { readFileSync } from "node:fs";
import { initSync, RelateDb } from "@relate/relate-wasm";
import { isReadOnly, must, type Exec } from "../../engine/graph";
import type { BlindData } from "./blind";

const BATCH = 2500;

/** Load the blinded data into a fresh Relate database. Nodes and edges are created in code order. */
export function buildGraph(data: BlindData, wasmPath: string): Exec {
  initSync({ module: readFileSync(wasmPath) });
  const db = new RelateDb();
  const exec: Exec = (q, p) => JSON.parse(db.execute(q, p ? JSON.stringify(p) : null));
  must(exec, "CREATE CONSTRAINT place_code FOR (p:Place) REQUIRE p.code IS UNIQUE");
  must(exec, "CREATE CONSTRAINT species_code FOR (s:Species) REQUIRE s.code IS UNIQUE");
  must(exec, "UNWIND $rows AS p CREATE (:Place {code: p.code, subregion: p.subregion, continent: p.continent})", { rows: data.places });
  const pos = new Map(data.places.map((p, i) => [p.code, i]));
  const recs = new Map<string, [number, number][]>();
  for (const [s, p, y] of data.records) {
    const list = recs.get(s);
    const e: [number, number] = [pos.get(p)!, y];
    if (list) list.push(e);
    else recs.set(s, [e]);
  }
  const rows = data.species.map((s) => ({ code: s.code, group: s.group, recs: recs.get(s.code) ?? [] }));
  for (let i = 0; i < rows.length; i += BATCH) {
    must(
      exec,
      `MATCH (p:Place) WITH p ORDER BY p.code WITH collect(p) AS places
       UNWIND $rows AS s
       CREATE (x:Species {code: s.code, group: s.group})
       WITH x, s, places UNWIND s.recs AS e
       WITH x, e, places[e[0]] AS p
       CREATE (x)-[:RECORDED_IN {year: e[1]}]->(p)`,
      { rows: rows.slice(i, i + BATCH) },
    );
  }
  const routes = data.routes.map((r) => [pos.get(r.from)!, pos.get(r.to)!, r.group, r.q, r.moved, r.eligible]);
  for (let i = 0; i < routes.length; i += 8000) {
    must(
      exec,
      `MATCH (p:Place) WITH p ORDER BY p.code WITH collect(p) AS places
       UNWIND $rows AS e
       WITH places[e[0]] AS a, places[e[1]] AS b, e
       CREATE (a)-[:ROUTE {group: e[2], q: e[3], moved: e[4], eligible: e[5]}]->(b)`,
      { rows: routes.slice(i, i + 8000) },
    );
  }
  return exec;
}

export class ToolError extends Error {}

type Input = Record<string, unknown>;

export interface ArrivalTool {
  name: string;
  description: string;
  input_schema: unknown;
  run(input: Input, exec: Exec): unknown;
}

const GROUPS = ["plants", "insects", "other"];
const PLACE = /^P\d{3}$/;
const SPECIES = /^S\d{5}$/;

function q(exec: Exec, query: string, params: Record<string, unknown> = {}): Record<string, unknown>[] {
  const r = exec(query, params);
  if (r.error) throw new ToolError(r.error);
  return r.rows;
}

function place(exec: Exec, input: Input, key = "place"): string {
  const v = String(input[key] ?? "").trim().toUpperCase();
  if (!PLACE.test(v)) throw new ToolError(`${key} must be a place code like P123, not ${JSON.stringify(input[key] ?? null)}`);
  if (!q(exec, "MATCH (p:Place {code: $c}) RETURN p.code AS c", { c: v }).length) throw new ToolError(`there is no place ${v}`);
  return v;
}

function species(exec: Exec, input: Input, key = "species"): string {
  const v = String(input[key] ?? "").trim().toUpperCase();
  if (!SPECIES.test(v)) throw new ToolError(`${key} must be a species code like S12345, not ${JSON.stringify(input[key] ?? null)}`);
  if (!q(exec, "MATCH (s:Species {code: $c}) RETURN s.code AS c", { c: v }).length) throw new ToolError(`there is no species ${v}`);
  return v;
}

function group(input: Input): string | null {
  const g = input.group;
  if (g === undefined || g === null || g === "" || g === "all") return null;
  if (typeof g !== "string" || !GROUPS.includes(g)) throw new ToolError("group must be plants, insects or other (or left out for all)");
  return g;
}

function int(input: Input, key: string, def: number, max: number): number {
  const v = input[key];
  if (v === undefined || v === null) return def;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new ToolError(`${key} must be a whole number`);
  return Math.min(v, max);
}

function year(input: Input, key: string, def: number): number {
  const v = input[key];
  if (v === undefined || v === null) return def;
  if (typeof v !== "number" || !Number.isInteger(v)) throw new ToolError(`${key} must be a year`);
  return v;
}

const round = (x: unknown, d = 4) => (typeof x === "number" ? Number(x.toFixed(d)) : x);

/** queries/watchlist.cypher, on the coded graph: there is only one capsule, so no asOf, and every record is <= 2000. */
export const LIKELY_NEXT_CYPHER = `MATCH (b:Place {code: $place})<-[rt:ROUTE]-(a:Place)<-[r:RECORDED_IN]-(t:Species)
WHERE rt.group = t.group AND ($group IS NULL OR t.group = $group)
  AND NOT EXISTS { MATCH (t)-[:RECORDED_IN]->(b) }
WITH b, t,
     sum(log(1 - rt.q) * CASE WHEN r.year > $T - 20 THEN 1.0 ELSE 0.3 END) AS lq,
     collect({from: a.code, q: rt.q}) AS via
MATCH (t)-[s:RECORDED_IN]->(p:Place)
WITH b, t, lq, via, count(p) AS spread, min(s.year) AS firstSeen,
     sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
WITH t, via, spread, firstSeen,
     (spread >= 5 AND firstSeen <= $T - 50 AND inSubregion = 0) AS possiblyNative,
     1 - exp(lq) + 0.000001 * spread AS score
RETURN t.code AS species, t.group AS group, score, spread, firstSeen, possiblyNative, via
ORDER BY possiblyNative ASC, score DESC, species ASC
SKIP $offset LIMIT $limit`;

/** The ranked list behind likely_next, as codes: the oracle of the dry run and the overlap diagnostic. */
export function likelyNext(exec: Exec, placeCode: string, limit: number, offset = 0, grp: string | null = null, cutoff = 2000): Record<string, unknown>[] {
  return q(exec, LIKELY_NEXT_CYPHER, { place: placeCode, group: grp, limit, offset, T: cutoff });
}

const SCHEMA =
  "(:Species {code, group})-[:RECORDED_IN {year}]->(:Place {code, subregion, continent}); (:Place)-[:ROUTE {group, q, moved, eligible}]->(:Place). " +
  "Every RECORDED_IN year is 2000 or earlier. ROUTEs are the learned routes (see routes_into). group is 'plants', 'insects' or 'other'.";

export const GRAPH_TOOLS: ArrivalTool[] = [
  {
    name: "list_places",
    description:
      "List places with their continent, world sub-region, how many foreign species were recorded there by the end of 2000 and how many of those were first recorded in 1991-2000. " +
      "Filter by continent or subregion; sorted by species recorded, most first.",
    input_schema: {
      type: "object",
      properties: { continent: { type: "string" }, subregion: { type: "string" }, limit: { type: "integer", description: "default 50, at most 100" }, offset: { type: "integer" } },
    },
    run(input, exec) {
      const rows = q(
        exec,
        `MATCH (p:Place) WHERE ($continent IS NULL OR toLower(p.continent) = toLower($continent)) AND ($subregion IS NULL OR toLower(p.subregion) = toLower($subregion))
         OPTIONAL MATCH (p)<-[r:RECORDED_IN]-(:Species)
         WITH p, count(r) AS species, sum(CASE WHEN r.year >= 1991 THEN 1 ELSE 0 END) AS recent
         RETURN p.code AS place, p.continent AS continent, p.subregion AS subregion, species, recent AS first_recorded_1991_2000
         ORDER BY species DESC, place ASC`,
        { continent: (input.continent as string) || null, subregion: (input.subregion as string) || null },
      );
      const limit = int(input, "limit", 50, 100);
      const offset = int(input, "offset", 0, 1e9);
      return { total_places: rows.length, offset, places: rows.slice(offset, offset + limit) };
    },
  },
  {
    name: "place_summary",
    description:
      "One place: its continent and sub-region, the foreign species recorded there by the end of 2000 by group, first records per decade from 1951, and the other places in its sub-region.",
    input_schema: { type: "object", properties: { place: { type: "string", description: "place code, e.g. P123" } }, required: ["place"] },
    run(input, exec) {
      const p = place(exec, input);
      const [info] = q(exec, "MATCH (p:Place {code: $p}) RETURN p.continent AS continent, p.subregion AS subregion", { p });
      const groups = q(exec, "MATCH (p:Place {code: $p})<-[:RECORDED_IN]-(s:Species) RETURN s.group AS group, count(s) AS species ORDER BY group", { p });
      const decades = q(
        exec,
        "MATCH (p:Place {code: $p})<-[r:RECORDED_IN]-(:Species) WHERE r.year >= 1951 RETURN 1951 + 10 * toInteger((r.year - 1951) / 10) AS from, count(r) AS first_records ORDER BY from",
        { p },
      ).map((d) => ({ decade: `${d.from}-${(d.from as number) + 9}`, first_records: d.first_records }));
      const neighbours = q(
        exec,
        `MATCH (p:Place {code: $p}), (n:Place) WHERE n.subregion = p.subregion AND n <> p
         OPTIONAL MATCH (n)<-[r:RECORDED_IN]-(:Species) WITH n, count(r) AS species RETURN n.code AS place, species ORDER BY species DESC, place`,
        { p },
      );
      return { place: p, ...info, species_by_group: groups, first_records_by_decade: decades, same_subregion: neighbours };
    },
  },
  {
    name: "records_in",
    description:
      "The foreign species recorded in one place by the end of 2000, with the year of each first record, newest first. Optional group and year range (from_year, to_year).",
    input_schema: {
      type: "object",
      properties: {
        place: { type: "string" },
        group: { type: "string", enum: GROUPS },
        from_year: { type: "integer" },
        to_year: { type: "integer" },
        limit: { type: "integer", description: "default 100, at most 300" },
        offset: { type: "integer" },
      },
      required: ["place"],
    },
    run(input, exec) {
      const p = place(exec, input);
      const rows = q(
        exec,
        `MATCH (s:Species)-[r:RECORDED_IN]->(:Place {code: $p}) WHERE ($g IS NULL OR s.group = $g) AND r.year >= $from AND r.year <= $to
         RETURN s.code AS species, s.group AS group, r.year AS year ORDER BY year DESC, species`,
        { p, g: group(input), from: year(input, "from_year", -10000), to: year(input, "to_year", 10000) },
      );
      const limit = int(input, "limit", 100, 300);
      const offset = int(input, "offset", 0, 1e9);
      return { place: p, total: rows.length, offset, records: rows.slice(offset, offset + limit).map((r) => [r.species, r.group, r.year]), columns: ["species", "group", "year"] };
    },
  },
  {
    name: "species_records",
    description: "One species: its group and every place where it was recorded by the end of 2000, with the year and the place's sub-region, earliest first.",
    input_schema: { type: "object", properties: { species: { type: "string", description: "species code, e.g. S12345" } }, required: ["species"] },
    run(input, exec) {
      const s = species(exec, input);
      const rows = q(
        exec,
        "MATCH (s:Species {code: $s})-[r:RECORDED_IN]->(p:Place) RETURN s.group AS group, p.code AS place, p.subregion AS subregion, r.year AS year ORDER BY year, place",
        { s },
      );
      return { species: s, group: rows[0]?.group ?? null, places: rows.length, records: rows.map((r) => [r.place, r.subregion, r.year]), columns: ["place", "subregion", "year"] };
    },
  },
  {
    name: "routes_into",
    description:
      "The strongest learned routes into a place. A route a -> b for a species group was learned from 1991-2000: species_eligible = species of that group in a and not in b by the end of 1990; " +
      "species_moved = how many of those were first recorded in b in 1991-2000; q = moved / eligible, shrunk towards the average with a pseudo-count of 20. " +
      "The 40 strongest incoming routes per place and group are kept. Optional group; from_places to see particular routes.",
    input_schema: {
      type: "object",
      properties: {
        place: { type: "string" },
        group: { type: "string", enum: GROUPS },
        from_places: { type: "array", items: { type: "string" } },
        limit: { type: "integer", description: "default 30, at most 120" },
      },
      required: ["place"],
    },
    run(input, exec) {
      const p = place(exec, input);
      const from = Array.isArray(input.from_places) ? input.from_places.map((c) => String(c).trim().toUpperCase()) : null;
      const rows = q(
        exec,
        `MATCH (a:Place)-[rt:ROUTE]->(:Place {code: $p}) WHERE ($g IS NULL OR rt.group = $g) AND ($from IS NULL OR a.code IN $from)
         RETURN a.code AS from, a.subregion AS from_subregion, rt.group AS group, rt.q AS q, rt.moved AS species_moved, rt.eligible AS species_eligible
         ORDER BY q DESC, from, group LIMIT $limit`,
        { p, g: group(input), from, limit: int(input, "limit", 30, 120) },
      );
      return { place: p, routes: rows.map((r) => ({ ...r, q: round(r.q, 5) })) };
    },
  },
  {
    name: "likely_next",
    description:
      "The route graph's forecast for one place: species not recorded there by the end of 2000, ranked by score = 1 - prod(1 - q)^w over the places the species is already in, " +
      "where q is the strength of the route (same group) from that place into this one and w is 1 if the species was first recorded in that place in 1981-2000, else 0.3; " +
      "ties go to the species recorded in more places. possibly_native marks a species recorded in at least 5 places, first recorded anywhere by 1950 and never in this place's sub-region " +
      "(probably native there); those come last. Each row: rank, species, group, score, places (where it is recorded), first_seen (earliest record anywhere), top_routes (its strongest sources). " +
      "Results over about 9,000 characters are cut: take 50 at a time with offset.",
    input_schema: {
      type: "object",
      properties: {
        place: { type: "string" },
        group: { type: "string", enum: GROUPS },
        limit: { type: "integer", description: "default 50, at most 100" },
        offset: { type: "integer" },
      },
      required: ["place"],
    },
    run(input, exec) {
      const p = place(exec, input);
      const limit = int(input, "limit", 50, 100);
      const offset = int(input, "offset", 0, 100000);
      const rows = likelyNext(exec, p, limit, offset, group(input));
      return {
        place: p,
        offset,
        species: rows.map((r, i) => {
          const via = (r.via as { from: string; q: number }[]).sort((x, y) => y.q - x.q || (x.from < y.from ? -1 : 1)).slice(0, 2);
          return {
            rank: offset + i + 1,
            species: r.species,
            group: r.group,
            score: round(r.score, 5),
            places: r.spread,
            first_seen: r.firstSeen,
            ...(r.possiblyNative ? { possibly_native: true } : {}),
            top_routes: via.map((v) => `${v.from} q=${round(v.q, 4)}`).join(", "),
          };
        }),
      };
    },
  },
  {
    name: "run_cypher",
    description: `Run any read-only Cypher query on the graph (no CREATE, MERGE, SET, DELETE or REMOVE). Schema: ${SCHEMA} Returns at most 50 rows.`,
    input_schema: { type: "object", properties: { query: { type: "string" }, params: { type: "object" } }, required: ["query"] },
    run(input, exec) {
      const cypher = String(input.query ?? "");
      if (!cypher.trim()) throw new ToolError("query is empty");
      if (!isReadOnly(cypher)) throw new ToolError("only read queries are allowed here");
      const given = input.params;
      if (given !== undefined && given !== null && (typeof given !== "object" || Array.isArray(given))) throw new ToolError("params must be an object");
      const r = exec(cypher, (given ?? {}) as Record<string, unknown>);
      if (r.error) throw new ToolError(r.error);
      return { columns: r.columns, rows: r.rows.slice(0, 50), total_rows: r.rows.length };
    },
  },
];

export function runGraphTool(name: string, input: Input, exec: Exec): unknown {
  const tool = GRAPH_TOOLS.find((t) => t.name === name);
  if (!tool) throw new ToolError(`there is no tool called ${name}`);
  return tool.run(input, exec);
}
