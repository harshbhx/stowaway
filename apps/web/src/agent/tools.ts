// The agent's tools. Each one runs named Relate queries on the graph in this tab and returns two
// things: a compact result for whoever asked (the model, or the built-in planner) and the exact
// queries it ran, so the page can show every query behind an answer. Both answer modes use these.
import { isReadOnly } from "../engine/graph";
import type { Params, QueryName, QueryResult, WatchRow } from "../engine/types";
import { fetchList, rankList, TODAY, type ListHost } from "../lib/lists";
import type { TrailRecorder } from "./trail";

export interface AgentHost extends ListHost {
  cypher<R = Record<string, unknown>>(text: string, params?: Params): Promise<QueryResult<R>>;
}

export interface TraceQuery {
  name: string;
  query: string;
  params: Params;
  rows: number;
  ms: number;
}

export interface ToolResult {
  output: unknown;
  queries: TraceQuery[];
}

/** Something an action offers the person: a view to open or a file to save. */
export type Offer =
  | { kind: "open"; label: string; href: string }
  | { kind: "download"; label: string; filename: string; text: string };

export interface ShortlistItem {
  species_id: number;
  name: string;
  common: string | null;
  place_id: number;
  place: string;
  as_of: number;
  note: string | null;
  added: string;
}

/** The person's own watch file: species they have decided to watch for, per place. */
export interface ShortlistStore {
  list(): ShortlistItem[];
  add(item: ShortlistItem): ShortlistItem[];
  /** without as_of, every year of that species at that place goes */
  remove(species_id: number, place_id: number, as_of?: number): ShortlistItem[];
}

export interface ToolContext {
  host: AgentHost;
  shortlist: ShortlistStore;
  /** where links point: "" on the site itself, the site's address elsewhere */
  baseUrl: string;
  offer?: (o: Offer) => void;
  /** where each call is kept in the graph's trail (agent/trail.ts); none in the unit tests of single tools */
  trail?: TrailRecorder;
}

export interface ToolDef {
  name: string;
  /** "read" tools only look; "action" tools change something or hand the person something */
  kind: "read" | "action";
  /** what the page shows for a step, e.g. "Find the place" */
  title: string;
  description: string;
  input_schema: { type: "object"; properties: Record<string, unknown>; required?: string[] };
  run(input: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult>;
}

export class ToolError extends Error {}

/** How many of a species' most recently recorded places queries/route_chains.cypher starts from. */
const SOURCES = 40;

export const CAPSULES = [1980, 1990, 2000, 2010, TODAY] as const;
export const GROUPS = ["insects", "plants", "other"] as const;

export const trace = (r: QueryResult): TraceQuery => ({ name: r.name, query: r.query, params: r.params, rows: r.rows.length, ms: r.ms });

export function int(input: Record<string, unknown>, key: string): number {
  const v = input[key];
  if (typeof v !== "number" || !Number.isInteger(v)) throw new ToolError(`${key} must be a whole number`);
  return v;
}

/** An optional list of whole numbers; absent gives null. Anything else the schema forbids is refused. */
export function intList(input: Record<string, unknown>, key: string): number[] | null {
  const v = input[key];
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || !v.every((x) => typeof x === "number" && Number.isInteger(x))) throw new ToolError(`${key} must be a list of whole numbers`);
  return v as number[];
}

/** A required piece of text. */
export function text(input: Record<string, unknown>, key: string): string {
  const v = input[key];
  if (typeof v !== "string") throw new ToolError(`${key} must be text`);
  return v;
}

/** A place_id that names a place in the graph; the host already holds them, so this is one indexed lookup. */
export async function placeId(host: AgentHost, input: Record<string, unknown>, key = "place_id"): Promise<number> {
  const id = int(input, key);
  const r = await host.cypher<{ n: number }>("MATCH (r:Region {id: $id}) RETURN count(r) AS n", { id });
  if (!r.rows[0]?.n) throw new ToolError(`no place with id ${id}; use find_place to look up a place_id`);
  return id;
}

/** A species_id that names a species in the graph. */
export async function speciesId(host: AgentHost, input: Record<string, unknown>, key = "species_id"): Promise<number> {
  const id = int(input, key);
  const r = await host.cypher<{ n: number }>("MATCH (t:Taxon {id: $id}) RETURN count(t) AS n", { id });
  if (!r.rows[0]?.n) throw new ToolError(`no species with id ${id}; use find_species to look up a species_id`);
  return id;
}

export function asOf(input: Record<string, unknown>): number {
  const v = input.as_of ?? TODAY;
  if (typeof v !== "number" || !(CAPSULES as readonly number[]).includes(v)) {
    throw new ToolError(`as_of must be one of ${CAPSULES.join(", ")} (${TODAY} means today)`);
  }
  return v;
}

export function group(input: Record<string, unknown>): (typeof GROUPS)[number] | null {
  const v = input.group;
  if (v === undefined || v === null || v === "all") return null;
  if (typeof v !== "string" || !(GROUPS as readonly string[]).includes(v)) throw new ToolError("group must be insects, plants, other or all");
  return v as (typeof GROUPS)[number];
}

export function limit(input: Record<string, unknown>, def: number, max: number): number {
  const v = input.limit ?? def;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) throw new ToolError("limit must be a positive whole number");
  return Math.min(v, max);
}

/** Full-text search treats these characters as syntax; a typed name should match as plain words. */
export function plainWords(text: string): string {
  return text.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, " ").replace(/\s+/g, " ").trim();
}

/** Letters without accents, lower case, so "México" and "Curaçao" meet "mexico" and "curacao". Letters that don't decompose get their usual plain spelling. */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[‘’]/g, "'")
    .replace(/ß/g, "ss")
    .replace(/[æÆ]/g, "ae")
    .replace(/[øØ]/g, "o")
    .replace(/[đĐ]/g, "d")
    .replace(/ł/gi, "l")
    .toLowerCase();
}

export async function q<R>(host: AgentHost, name: QueryName, params: Params, queries: TraceQuery[]) {
  const r = await host.query<R>(name, params);
  queries.push(trace(r as unknown as QueryResult));
  return r;
}

interface Window { year: number; routesFrom: number; routesUntil: number; revealFrom: number | null; revealTo: number | null }

export async function capsule(host: AgentHost, year: number, queries: TraceQuery[]): Promise<Window> {
  const r = await q<Window>(host, "capsule_info", {}, queries);
  const c = r.rows.find((x) => x.year === year);
  if (!c) throw new ToolError(`no capsule for ${year}`);
  return c;
}

const speciesOut = (r: WatchRow, i: number) => {
  const via = [...r.via].sort((a, b) => b.q - a.q);
  return {
    rank: i + 1,
    id: r.id,
    name: r.name,
    common: r.common,
    group: r.group,
    score: Number(r.score.toFixed(3)),
    recorded_in_places: r.spread,
    rides_in_from: via.slice(0, 3).map((v) => ({ place: v.place, place_id: v.placeId, route_q: Number(v.q.toFixed(3)), recorded_there_since: v.since })),
    other_routes: Math.max(0, via.length - 3),
  };
};

export const READ_TOOLS: ToolDef[] = [
  {
    name: "find_place",
    kind: "read",
    title: "Find the place",
    description: "Find a country, island or region by name. Returns up to 5 matches with their place_id. Call this before any tool that needs a place_id.",
    input_schema: { type: "object", properties: { name: { type: "string", description: "Place name, e.g. 'India' or 'United Kingdom'" } }, required: ["name"] },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const name = text(input, "name");
      const words = plainWords(name);
      if (!words) throw new ToolError("name is empty");
      type Row = { id: number; name: string; subregion: string };
      let r = await q<Row>(host, "search_place", { text: words, limit: 5 }, queries);
      // the index keeps accents: try the plain spelling, then compare the plain spelling of every place name
      const plain = foldText(words);
      if (!r.rows.length && plain !== words.toLowerCase()) r = await q<Row>(host, "search_place", { text: plain, limit: 5 }, queries);
      if (!r.rows.length) {
        const all = await host.cypher<Row>("MATCH (r:Region) RETURN r.id AS id, r.name AS name, r.subregion AS subregion ORDER BY r.name");
        queries.push(trace({ ...all, name: "cypher" } as unknown as QueryResult));
        const want = plain.split(" ");
        const rows = all.rows.filter((x) => {
          const have = foldText(x.name).split(/[^a-z]+/);
          return want.every((w) => have.includes(w));
        });
        r = { ...all, rows: rows.slice(0, 5) };
      }
      return { output: { matches: r.rows.map(({ id, name, subregion }) => ({ place_id: id, name, subregion })) }, queries };
    },
  },
  {
    name: "find_species",
    kind: "read",
    title: "Find the species",
    description: "Find a species by scientific or common name. Returns up to 5 matches with their species_id, how many places each is recorded in, and when it was first recorded anywhere.",
    input_schema: { type: "object", properties: { name: { type: "string", description: "Scientific or common name, e.g. 'Asian tiger mosquito'" } }, required: ["name"] },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const words = plainWords(text(input, "name")).split(" ").filter(Boolean);
      if (!words.length) throw new ToolError("name is empty");
      type Row = { id: number; name: string; common: string | null; group: string; places: number; firstSeen: number };
      // all the words first; if that finds nothing, any of them
      const look = async (ws: string[]) => {
        let found = await q<Row>(host, "search_species", { text: ws.join(" AND "), limit: 5 }, queries);
        if (!found.rows.length && ws.length > 1) found = await q<Row>(host, "search_species", { text: ws.join(" OR "), limit: 5 }, queries);
        return found;
      };
      let r = await look(words);
      // the index keeps accents: if the name as typed finds nothing, try it without them
      const plain = foldText(words.join(" ")).split(" ").filter(Boolean);
      if (!r.rows.length && plain.join(" ") !== words.join(" ").toLowerCase()) r = await look(plain);
      return {
        output: { matches: r.rows.map((x) => ({ species_id: x.id, name: x.name, common: x.common, group: x.group, recorded_in_places: x.places, first_recorded: x.firstSeen })) },
        queries,
      };
    },
  },
  {
    name: "watch_list",
    kind: "read",
    title: "Rank the watch list",
    description:
      "The ranked watch list for one place: foreign species not yet recorded there, scored by the routes from the places they are already in. as_of picks the graph: 2023 is today; 1980, 1990, 2000 and 2010 are sealed past graphs that know nothing after that year. Today's list sets aside species GBIF already holds records of in that country.",
    input_schema: {
      type: "object",
      properties: {
        place_id: { type: "integer" },
        as_of: { type: "integer", enum: [...CAPSULES], description: "2023 for today" },
        group: { type: "string", enum: ["all", ...GROUPS] },
        limit: { type: "integer", description: "How many species to return, at most 50 (default 10)" },
      },
      required: ["place_id"],
    },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const place = await placeId(host, input);
      const year = asOf(input);
      const g = group(input);
      const n = limit(input, 10, 50);
      const got = await fetchList({ place, year, group: g }, host);
      queries.push(trace(got.result));
      if (got.seen) queries.push(trace(got.seen.result));
      const { ranked, there } = rankList(got.rows, got.seen, n);
      const win = await capsule(host, year, queries);
      return {
        output: {
          place_id: place,
          as_of: year,
          group: g ?? "all",
          routes_learned_from: [win.routesFrom, win.routesUntil],
          // "there" holds every species set aside as already present: GBIF holds 10 or more records, or the country's GRIIS checklist lists it
          ...(got.seen ? { set_aside_already_recorded_in_country_per_gbif: there.length, of_which_on_griis_checklist: there.filter((r) => got.seen!.rows.get(r.id)?.griis).length } : {}),
          species: ranked.map(speciesOut),
        },
        queries,
      };
    },
  },
  {
    name: "where_next",
    kind: "read",
    title: "Follow one species",
    description: "The places one species is most likely to be first recorded in next, with the routes behind each. The watch list turned around.",
    input_schema: {
      type: "object",
      properties: { species_id: { type: "integer" }, as_of: { type: "integer", enum: [...CAPSULES] }, limit: { type: "integer", description: "at most 25 (default 10)" } },
      required: ["species_id"],
    },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const taxon = await speciesId(host, input);
      const year = asOf(input);
      await host.routes(year);
      const r = await q<{ id: number; name: string; subregion: string; score: number; via: WatchRow["via"] }>(host, "where_next", { taxon, asOf: year, limit: limit(input, 10, 25) }, queries);
      return {
        output: {
          species_id: taxon,
          as_of: year,
          places: r.rows.map((x, i) => ({
            rank: i + 1,
            place_id: x.id,
            name: x.name,
            subregion: x.subregion,
            score: Number(x.score.toFixed(3)),
            rides_in_from: [...x.via].sort((a, b) => b.q - a.q).slice(0, 3).map((v) => ({ place: v.place, route_q: Number(v.q.toFixed(3)), recorded_there_since: v.since })),
          })),
        },
        queries,
      };
    },
  },
  {
    name: "how_it_could_get_here",
    kind: "read",
    title: "Trace the routes",
    description:
      "How the routes connect a species to a place: the strongest chains of up to three ROUTE hops from places the species is already recorded in to the place, each hop with its route strength, ranked by the product of the strengths. A description of the route graph, not a forecast: the back-test found that places on such chains do not predict where a species goes. Use it for questions like 'How could the brown marmorated stink bug reach Spain?'. as_of picks the graph, as in watch_list.",
    input_schema: {
      type: "object",
      properties: {
        species_id: { type: "integer" },
        place_id: { type: "integer", description: "the place the chains end in" },
        as_of: { type: "integer", enum: [...CAPSULES] },
        limit: { type: "integer", description: "how many chains, at most 10 (default 5)" },
      },
      required: ["species_id", "place_id"],
    },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const taxon = await speciesId(host, input);
      const place = await placeId(host, input);
      const year = asOf(input);
      await host.routes(year);
      const path = await q<{ id: number; year: number }>(host, "species_path", { id: taxon }, queries);
      const known = path.rows.filter((x) => x.year <= year);
      const here = known.find((x) => x.id === place);
      const r = await q<{ places: string[]; ids: number[]; qs: number[]; hops: number; score: number }>(host, "route_chains", { taxon, place, asOf: year, sources: SOURCES, limit: limit(input, 5, 10) }, queries);
      const win = await capsule(host, year, queries);
      return {
        output: {
          species_id: taxon,
          place_id: place,
          as_of: year,
          routes_learned_from: [win.routesFrom, win.routesUntil],
          recorded_in_places: known.length,
          started_from_places: Math.min(known.length - (here ? 1 : 0), SOURCES),
          already_recorded_in_place: here ? here.year : null,
          note: "How the routes connect, a description of the route graph. It is not a forecast that the species will travel this way.",
          chains: r.rows.map((c, i) => ({
            rank: i + 1,
            from: c.places[0],
            from_place_id: c.ids[0],
            places: c.places,
            place_ids: c.ids,
            hops: c.qs.map((v, k) => ({ from: c.places[k], to: c.places[k + 1], route_q: Number(v.toFixed(4)) })),
            n_hops: c.hops,
            direct: c.hops === 1,
            score: Number(c.score.toPrecision(3)),
          })),
        },
        queries,
      };
    },
  },
  {
    name: "route_evidence",
    kind: "read",
    title: "Weigh the routes",
    description:
      "The evidence behind routes into a place: for each source place and species group, route_q (the smoothed strength), species_moved (species already in the source that were first recorded in this place during the learning decade) and species_eligible (species in the source and not yet in this place at its start). Give from_place_ids to see particular routes.",
    input_schema: {
      type: "object",
      properties: {
        place_id: { type: "integer" },
        as_of: { type: "integer", enum: [...CAPSULES] },
        from_place_ids: { type: "array", items: { type: "integer" } },
        group: { type: "string", enum: ["all", ...GROUPS] },
      },
      required: ["place_id"],
    },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const place = await placeId(host, input);
      const year = asOf(input);
      const g = group(input);
      const from = intList(input, "from_place_ids");
      await host.routes(year);
      const r = await q<{ id: number; name: string; group: string; q: number; moved: number; eligible: number }>(host, "routes_into", { place, asOf: year, limit: 400 }, queries);
      const win = await capsule(host, year, queries);
      const rows = r.rows.filter((x) => (!g || x.group === g) && (!from?.length || from.includes(x.id)));
      return {
        output: {
          place_id: place,
          as_of: year,
          learning_decade: [win.routesFrom, win.routesUntil],
          routes: rows.slice(0, 20).map((x) => ({ from: x.name, from_place_id: x.id, group: x.group, route_q: Number(x.q.toFixed(3)), species_moved: x.moved, species_eligible: x.eligible })),
        },
        queries,
      };
    },
  },
  {
    name: "what_arrived",
    kind: "read",
    title: "Check what really arrived",
    description: "For a past graph (as_of 1980 to 2010): which of these species were first recorded in the place in the ten years after as_of. This is how a past list is graded. Not possible for today's list.",
    input_schema: {
      type: "object",
      properties: { place_id: { type: "integer" }, as_of: { type: "integer", enum: [1980, 1990, 2000, 2010] }, species_ids: { type: "array", items: { type: "integer" } } },
      required: ["place_id", "as_of", "species_ids"],
    },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const place = await placeId(host, input);
      const year = asOf(input);
      if (year === TODAY) throw new ToolError("today's list can't be checked yet: its ten years haven't happened");
      const ids = intList(input, "species_ids") ?? [];
      if (!ids.length) throw new ToolError("species_ids is empty");
      const r = await q<{ id: number; arrived: number }>(host, "reveal", { place, asOf: year, ids }, queries);
      return { output: { place_id: place, as_of: year, window: [year + 1, year + 10], checked: ids.length, arrived: r.rows.map((x) => ({ species_id: x.id, first_recorded: x.arrived })) }, queries };
    },
  },
  {
    name: "run_cypher",
    kind: "read",
    title: "Run a read-only query",
    description:
      "Run any read-only Cypher query on the graph (no CREATE, MERGE, SET, DELETE or REMOVE). Schema: (:Taxon {id, name, common, group, taxaGroup})-[:RECORDED_IN {year}]->(:Region {id, name, subregion, continent, iso2, location}); (:Region)-[:ROUTE {asOf, group, q, moved, eligible}]->(:Region) for the as_of values whose routes are loaded; (:Taxon)-[:SEEN_IN {records}]->(:Region) is GBIF's present-day evidence. The agent's own trail is kept in the same graph: (:Session {id})-[:HAS_CALL {ts}]->(:ToolCall {seq, turn, name, ask, status, rows})-[:TOUCHED]->(:Region | :Taxon) for every earlier lookup, and (:Session)-[:ANSWERED {ts}]->(:Answer {turn, ask, text})-[:BASED_ON]->(:ToolCall) for every earlier answer; ts is epoch milliseconds. Returns at most 50 rows.",
    input_schema: { type: "object", properties: { query: { type: "string" }, params: { type: "object" } }, required: ["query"] },
    async run(input, { host }) {
      const cypher = text(input, "query");
      if (!cypher.trim()) throw new ToolError("query is empty");
      if (!isReadOnly(cypher)) throw new ToolError("only read queries are allowed here");
      const given = input.params;
      if (given !== undefined && given !== null && (typeof given !== "object" || Array.isArray(given))) throw new ToolError("params must be an object");
      const params = (given ?? {}) as Params;
      const r = await host.cypher(cypher, params);
      return { output: { columns: r.columns, rows: r.rows.slice(0, 50), total_rows: r.rows.length }, queries: [trace({ ...r, name: "cypher" } as QueryResult)] };
    },
  },
];

/** Keep what goes back to a model within a sensible size. */
export function forModel(output: unknown, max = 9000): string {
  const s = JSON.stringify(output);
  return s.length <= max ? s : `${s.slice(0, max)}… (cut at ${max} characters)`;
}
