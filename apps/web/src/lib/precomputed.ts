// Answers computed ahead of time. The records are sealed, so what the first screens show (each place's watch lists
// for every year and group with the two simple rules' lists beside them, what Reveal shows for the sealed years, the
// overview's cards, the map's routes) is computed once by Relate in Node, with the same
// queries and the same code as the tab (lib/views.ts, lib/lists.ts on engine/nodeHost.ts), and served as one small
// file per place (public/precomputed/<id>.json, made by `pnpm --filter @stowaway/web precompute`). A page shows it
// at once, labelled as such, while the tab builds or opens its own graph; the tab then asks the same questions
// live and checks the answers match (lib/verify.ts).
//
// A list keeps the rows the pages show: the top 20, the ones set aside as already recorded in the country and the
// possibly native ones (rankList gives the same three lists from these rows as from all of them). Names of places
// come from places.json; a species' name, everyday name, GBIF key, group and finer group are stored once per file.
import { answersRevision } from "../engine/cache";
import { QUERIES } from "../engine/graph";
import type { QueryName, QueryResult, SeenRow, WatchRow } from "../engine/types";
import { fetchJson, YEARS, type PlaceRow } from "./data";
import { CHECKS, onGriis, rankList, SHOW, TODAY, type FetchedList, type ListAsk } from "./lists";
import { LIST_LEN, type ListSourceRow } from "./listSources";
import { NEAR_KM } from "./near";
import type { Details, HubRow, MapRoute, MapView, NearRow, RevealView, RuleList, RuleRow, Rules, Track } from "./views";

export const FORMAT = 1;
export const GROUPS = [null, "insects", "plants", "other"] as const;

/** [place id, route strength, first recorded there] */
type ViaC = [number, number, number];
/** [species id, score, spread, first seen, possibly native (0 or 1), the routes it would ride in on] */
type RowC = [number, number, number, number, number, ViaC[]];
/** [records GBIF holds in the place's country, checked by GBIF (0 or 1)], for each row, today's lists only */
type SeenC = [number, number];
interface ListC { rows: RowC[]; seen?: SeenC[]; scope?: string | null; ms: number; seenMs?: number }
/** [from place id, group, strength, species moved, species that could have] */
type RouteC = [number, string, number, number, number];
/** [species id, what the rule ranks by: places it is in (size rule), places of the same world region (neighbour rule)] */
type RuleRowC = [number, number];
/** the size rule's top 20 (s) and the neighbour rule's (n), and how long each query took */
interface RulesC { s: RuleRowC[]; n: RuleRowC[]; ms: [number, number] }
/** [species id, the year it was first recorded in the place], for those recorded within the ten years */
type HitC = [number, number];
/** Reveal: the hits of the list's top 20 (g), of the size rule's (s) and of the neighbour rule's (n) */
interface RevealC { g: HitC[]; s: HitC[]; n: HitC[]; ms: [number, number, number] }
/** [source place id, its part of the list's score, listed species it holds, largest observed moves, strongest route];
 *  its name and position come from places.json */
type SourceC = [number, number, number, number, number];

export interface PlaceFile {
  v: number;
  /** the export these answers were computed on (manifest.json's sha256) */
  sha: string;
  /** the checks today's lists were made with (lists.ts CHECKS): a file made with other ones is not used */
  checks?: string;
  place: number;
  /** species id: [scientific name, everyday name, GBIF key, group, finer group] */
  species: Record<string, [string, string | null, string | null, WatchRow["group"], string]>;
  /** "<year> <group or all>": the list */
  lists: Record<string, ListC>;
  details: { routes: RouteC[]; near: number; ms: number };
  lastTime: { hits: number; of: number } | { none: true };
  /** "<year>": the map's routes in, what is near, and how long Relate took */
  maps: Record<string, { routes: RouteC[]; near: [number, string, string, number, string[]][]; ms: [number, number] }>;
  /** "<year> <group or all>": the two simple rules' lists, every year */
  rules?: Record<string, RulesC>;
  /** "<year> <group or all>", the sealed years: what Reveal shows */
  reveal?: Record<string, RevealC>;
  /** "<year> <group or all>": where the list's top 100 come from, the map's "Your list" (queries/list_sources.cypher) */
  sources?: Record<string, { rows: SourceC[]; ms: number }>;
  /** species id: the GBIF records in the place's country, 1 to 9, for the species on today's lists that GBIF was asked
   *  about. Too few to set a species aside, so not in the graph (SEEN_IN holds 10 or more): read by the precompute
   *  from the committed GBIF cache SEEN_IN was built from (data/gbif/occurrences_by_country.csv). The tab has
   *  nothing to check them against, so they are shown as GBIF's counts, not as Relate's answer. */
  few?: Record<string, number>;
}

export interface CommonFile {
  v: number;
  sha: string;
  /** "<year>": the stepping-stone places, as queries/hubs.cypher returns them */
  hubs: Record<string, { rows: HubRow[]; ms: number }>;
}

export const listKey = (year: number, group: string | null) => `${year} ${group ?? "all"}`;

/* ------------------------------------------------------------------ compacting (Node, and the tab's live check) */
/** The rows of a list the pages show, compacted. The same function makes the file and checks it in the tab. */
export function compactList(got: FetchedList, species: PlaceFile["species"]): ListC {
  const { ranked, there, natives } = rankList(got.rows, got.seen, SHOW);
  const keepIds = new Set([...ranked, ...there, ...natives].map((r) => r.id));
  const rows = got.rows.filter((r) => keepIds.has(r.id));
  for (const r of rows) species[r.id] ??= [r.name, r.common, r.gbifKey, r.group, r.fine];
  const out: ListC = { rows: rows.map((r) => [r.id, r.score, r.spread, r.firstSeen, r.possiblyNative ? 1 : 0, r.via.map((v) => [v.placeId, v.q, v.since])]), ms: round(got.result.ms) };
  if (got.seen) {
    out.seen = rows.map((r) => {
      const s = got.seen!.rows.get(r.id);
      return [s?.records ?? 0, s?.checked ? 1 : 0];
    });
    out.scope = got.seen.result.rows.length ? (got.seen.result.rows[0] as unknown as SeenRow).scope : null;
    out.seenMs = round(got.seen.result.ms);
  }
  return out;
}

export const compactRoutes = (rows: { id: number; group: string; q: number; moved: number; eligible: number }[]): RouteC[] =>
  rows.map((r) => [r.id, r.group, r.q, r.moved, r.eligible]);

export function compactDetails(d: Details): PlaceFile["details"] {
  return { routes: compactRoutes(d.routes), near: d.near, ms: round(d.result.ms) };
}

export function compactMap(m: MapView): PlaceFile["maps"][string] {
  return {
    routes: compactRoutes(m.routes.rows),
    near: m.near.rows.map((r) => [r.id, r.name, r.group, r.km, r.near]),
    ms: [round(m.routes.ms), round(m.near.ms)],
  };
}

export const compactTrack = (t: Track): PlaceFile["lastTime"] => ("none" in t ? { none: true } : { hits: t.hits, of: t.of });

/** The rules' lists, compacted; their species' names go to the file's species table. */
export function compactRules(r: Rules, species: PlaceFile["species"]): RulesC {
  for (const x of [...r.size.rows, ...r.neighbour.rows]) species[x.id] ??= [x.name, x.common, x.gbifKey, x.group, x.fine];
  const rows = (l: RuleList): RuleRowC[] => l.rows.map((x) => [x.id, x.count]);
  return { s: rows(r.size), n: rows(r.neighbour), ms: [round(r.size.result.ms), round(r.neighbour.result.ms)] };
}

/** The map's "Your list", compacted. */
export const compactSources = (r: QueryResult<ListSourceRow>): NonNullable<PlaceFile["sources"]>[string] => ({
  rows: r.rows.map((x) => [x.id, x.contribution, x.species, x.moves, x.q]),
  ms: round(r.ms),
});

/** Reveal, compacted: only the species that were recorded, by year then id. */
export function compactReveal(r: RevealView): RevealC {
  const hits = (m: Map<number, number>): HitC[] => [...m].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  return { g: hits(r.arrived), s: hits(r.size), n: hits(r.neighbour), ms: [round(r.result.ms), round(r.rules.size.ms), round(r.rules.neighbour.ms)] };
}

const round = (ms: number) => Math.round(ms * 10) / 10;

/* ------------------------------------------------------------------ expanding (the tab) */
let places: Map<number, PlaceRow> | null = null;
let common: Promise<CommonFile | null> | null = null;
const files = new Map<number, Promise<PlaceFile | null>>();
const settled = new Map<number, boolean>();

/** Whether a place's precomputed answers are still on their way ("pending"), there ("ready") or not to be had. */
export function precomputedState(place: number): "pending" | "ready" | "missing" | "unasked" {
  if (!files.has(place)) return "unasked";
  const s = settled.get(place);
  return s === undefined ? "pending" : s ? "ready" : "missing";
}

/** A result as a page shows it, marked as computed ahead of time. */
function result<R>(name: QueryName, params: Record<string, unknown>, rows: R[], ms: number): QueryResult<R> {
  return { name, query: QUERIES[name], params, rows, columns: rows.length ? Object.keys(rows[0] as object) : [], ms, precomputed: true };
}

function expandList(file: PlaceFile, ask: ListAsk, c: ListC): FetchedList {
  const name = (id: number) => places?.get(id)?.name ?? String(id);
  const today = ask.year === TODAY;
  const rows: WatchRow[] = c.rows.map(([id, score, spread, firstSeen, possiblyNative, via]) => {
    const [sci, common, gbifKey, group, fine] = file.species[id];
    return { id, name: sci, common, gbifKey, group, fine, score, spread, firstSeen, possiblyNative: possiblyNative === 1, via: via.map(([placeId, q, since]) => ({ place: name(placeId), placeId, q, since })) };
  });
  const params = { place: ask.place, asOf: ask.year, limit: today ? 140 : 60, group: ask.group, fine: null };
  const got: FetchedList = { rows, result: result("watchlist", params, rows, c.ms) as unknown as QueryResult, seen: null };
  if (c.seen) {
    const seen: SeenRow[] = rows.map((r, i) => ({ id: r.id, gbifKey: r.gbifKey, checked: c.seen![i][1] === 1, records: c.seen![i][0], scope: c.scope ?? null, ...(onGriis(ask.place, r.id) ? { griis: true } : {}) }));
    got.seen = { rows: new Map(seen.map((s) => [s.id, s])), result: result("seen_in", { place: ask.place, ids: rows.map((r) => r.id) }, seen, c.seenMs ?? 0) as unknown as QueryResult, place: ask.place };
  }
  return got;
}

function expandRoutes(rows: RouteC[]): MapRoute[] {
  return rows.map(([id, group, q, moved, eligible]) => {
    const p = places?.get(id);
    return { id, name: p?.name ?? String(id), lat: p?.lat ?? 0, lon: p?.lon ?? 0, group, q, moved, eligible };
  });
}

function expandRules(file: PlaceFile, ask: ListAsk, c: RulesC): Rules {
  const params = { place: ask.place, asOf: ask.year, limit: SHOW, group: ask.group, fine: null };
  const rows = (xs: RuleRowC[]): RuleRow[] =>
    xs.map(([id, count]) => {
      const [name, common, gbifKey, group, fine] = file.species[id];
      return { id, name, common, gbifKey, group, fine, count };
    });
  const size = rows(c.s);
  const neighbour = rows(c.n);
  return {
    size: { rows: size, result: result("size_rule", params, size.map((r) => ({ id: r.id, name: r.name, spread: r.count })), c.ms[0]) as unknown as QueryResult },
    neighbour: { rows: neighbour, result: result("neighbour_rule", params, neighbour.map((r) => ({ id: r.id, name: r.name, neighbours: r.count })), c.ms[1]) as unknown as QueryResult },
  };
}

function expandReveal(ask: ListAsk, c: RevealC, list: FetchedList, rules: Rules): RevealView {
  const q = (ids: number[], hits: HitC[], ms: number) =>
    result("reveal", { place: ask.place, asOf: ask.year, ids }, hits.map(([id, arrived]) => ({ id, arrived })), ms) as unknown as QueryResult;
  return {
    arrived: new Map(c.g),
    size: new Map(c.s),
    neighbour: new Map(c.n),
    result: q(rankList(list.rows, list.seen).ranked.map((r) => r.id), c.g, c.ms[0]),
    rules: { size: q(rules.size.rows.map((r) => r.id), c.s, c.ms[1]), neighbour: q(rules.neighbour.rows.map((r) => r.id), c.n, c.ms[2]) },
  };
}

export interface Expanded {
  lists: [ListAsk, FetchedList][];
  details: Details;
  lastTime: Track;
  maps: MapView[];
  rules: [ListAsk, Rules][];
  reveals: [ListAsk, RevealView][];
  /** species id: GBIF records in the place's country, 1 to 9 (today's lists) */
  few: Map<number, number>;
  /** the map's "Your list", by year and group */
  sources: [{ place: number; year: number; group: string | null }, QueryResult<ListSourceRow>][];
}

export function expandPlace(file: PlaceFile, hubs?: CommonFile["hubs"], ps?: PlaceRow[]): Expanded {
  if (ps) places ??= new Map(ps.map((p) => [p.id, p]));
  const place = file.place;
  const lists: [ListAsk, FetchedList][] = [];
  const rules: [ListAsk, Rules][] = [];
  const reveals: [ListAsk, RevealView][] = [];
  for (const year of YEARS) for (const group of GROUPS) {
    const key = listKey(year, group);
    const c = file.lists[key];
    if (!c) continue;
    const ask: ListAsk = { place, year, group, fine: null };
    const list = expandList(file, ask, c);
    lists.push([ask, list]);
    const r = file.rules?.[key];
    if (!r) continue;
    const rl = expandRules(file, ask, r);
    rules.push([ask, rl]);
    const rv = file.reveal?.[key];
    if (rv) reveals.push([ask, expandReveal(ask, rv, list, rl)]);
  }
  const sources: Expanded["sources"] = [];
  for (const year of YEARS) for (const group of GROUPS) {
    const c = file.sources?.[listKey(year, group)];
    if (!c) continue;
    const rows: ListSourceRow[] = c.rows.map(([id, contribution, species, moves, q]) => {
      const p = places?.get(id);
      return { id, name: p?.name ?? String(id), lat: p?.lat ?? 0, lon: p?.lon ?? 0, contribution, species, moves, q };
    });
    sources.push([{ place, year, group }, result("list_sources", { place, asOf: year, limit: LIST_LEN, group }, rows, c.ms)]);
  }
  const routes = expandRoutes(file.details.routes);
  const details: Details = { place, routes, near: file.details.near, result: result("routes_into", { place, asOf: TODAY, limit: 200 }, routes, file.details.ms) as unknown as QueryResult };
  const lastTime: Track = "none" in file.lastTime ? { place, none: true } : { place, ...file.lastTime };
  const maps: MapView[] = [];
  for (const [y, m] of Object.entries(file.maps)) {
    const year = Number(y);
    const h = hubs?.[y] ?? hubsNow?.[y];
    if (!h) continue;
    const near: NearRow[] = m.near.map(([id, name, group, km, nearBy]) => ({ id, name, group, km, near: nearBy }));
    maps.push({
      place,
      year,
      routes: result("routes_into", { place, asOf: year, limit: 400 }, expandRoutes(m.routes), m.ms[0]),
      near: result("near_border", { place, asOf: year, km: NEAR_KM, limit: 10 }, near, m.ms[1]),
      hubs: result("hubs", { asOf: year, group: null, limit: 12 }, h.rows, h.ms),
    });
  }
  const few = new Map(Object.entries(file.few ?? {}).map(([id, n]) => [Number(id), n]));
  return { lists, details, lastTime, maps, rules, reveals, few, sources };
}

let hubsNow: CommonFile["hubs"] | null = null;

const BASE = `${import.meta.env?.BASE_URL ?? "/"}precomputed/`;

async function getJson<T>(url: string): Promise<T | null> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 5000);
  try {
    // ahead of Relate's own downloads (the worker asks for those at low priority)
    const res = await fetch(url, { signal: stop.signal, priority: "high" } as RequestInit);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** The place's precomputed answers, fetched once; null if there are none (or they are for another export). */
/** The start page's story (lib/views.ts computeStory), as public/precomputed/story.json holds it. */
export interface StoryFile {
  v: number;
  sha: string;
  rows: WatchRow[];
  arrived: [number, number][];
  ms: number;
}

let story: Promise<StoryFile | null> | null = null;
/** The start page's story made ahead of time, or null (none, another graph, or not in time). Fetched once. */
export function fetchStory(): Promise<StoryFile | null> {
  if (typeof fetch !== "function" || typeof window === "undefined") return Promise.resolve(null);
  story ??= Promise.all([getJson<StoryFile>(`${BASE}story.json`), fetchJson<{ sha256: string }>("manifest.json").catch(() => null)]).then(([f, manifest]) =>
    f && f.v === FORMAT && (!manifest || f.sha === manifest.sha256) ? f : null,
  );
  return story;
}

export function fetchPlace(place: number): Promise<PlaceFile | null> {
  if (typeof fetch !== "function" || typeof window === "undefined") return Promise.resolve(null);
  let f = files.get(place);
  if (!f) {
    common ??= getJson<CommonFile>(`${BASE}common.json`);
    f = Promise.all([getJson<PlaceFile>(`${BASE}${place}.json`), common, fetchJson<PlaceRow[]>("places.json").catch(() => null), fetchJson<{ sha256: string }>("manifest.json").catch(() => null)]).then(([file, c, ps, manifest]) => {
      if (!file || !c || !ps || file.v !== FORMAT || file.checks !== CHECKS || (manifest && file.sha !== manifest.sha256)) return null;
      places ??= new Map(ps.map((p) => [p.id, p]));
      hubsNow = c.hubs;
      return file;
    });
    files.set(place, f);
    // when a place turns out to have none, pages waiting on it redraw (to say they wait for the tab's graph)
    void f.then((file) => {
      settled.set(place, !!file);
      if (!file) answersRevision.bump();
    });
  }
  return f;
}
