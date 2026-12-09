// Answers computed ahead of time. The records are sealed, so what the first screens show (each place's watch lists
// for every year and group, the overview's cards, the map's routes) is computed once by Relate in Node, with the same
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
import { rankList, SHOW, TODAY, type FetchedList, type ListAsk } from "./lists";
import type { Details, HubRow, MapRoute, MapView, NearRow, Track } from "./views";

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

export interface PlaceFile {
  v: number;
  /** the export these answers were computed on (manifest.json's sha256) */
  sha: string;
  place: number;
  /** species id: [scientific name, everyday name, GBIF key, group, finer group] */
  species: Record<string, [string, string | null, string | null, WatchRow["group"], string]>;
  /** "<year> <group or all>": the list */
  lists: Record<string, ListC>;
  details: { routes: RouteC[]; near: number; ms: number };
  lastTime: { hits: number; of: number } | { none: true };
  /** "<year>": the map's routes in, what is near, and how long Relate took */
  maps: Record<string, { routes: RouteC[]; near: [number, string, string, number, string[]][]; ms: [number, number] }>;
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
    const seen: SeenRow[] = rows.map((r, i) => ({ id: r.id, gbifKey: r.gbifKey, checked: c.seen![i][1] === 1, records: c.seen![i][0], scope: c.scope ?? null }));
    got.seen = { rows: new Map(seen.map((s) => [s.id, s])), result: result("seen_in", { place: ask.place, ids: rows.map((r) => r.id) }, seen, c.seenMs ?? 0) as unknown as QueryResult };
  }
  return got;
}

function expandRoutes(rows: RouteC[]): MapRoute[] {
  return rows.map(([id, group, q, moved, eligible]) => {
    const p = places?.get(id);
    return { id, name: p?.name ?? String(id), lat: p?.lat ?? 0, lon: p?.lon ?? 0, group, q, moved, eligible };
  });
}

export interface Expanded {
  lists: [ListAsk, FetchedList][];
  details: Details;
  lastTime: Track;
  maps: MapView[];
}

export function expandPlace(file: PlaceFile, hubs?: CommonFile["hubs"], ps?: PlaceRow[]): Expanded {
  if (ps) places ??= new Map(ps.map((p) => [p.id, p]));
  const place = file.place;
  const lists: [ListAsk, FetchedList][] = [];
  for (const year of YEARS) for (const group of GROUPS) {
    const c = file.lists[listKey(year, group)];
    if (c) lists.push([{ place, year, group, fine: null }, expandList(file, { place, year, group }, c)]);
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
      near: result("near_border", { place, asOf: year, km: 800, limit: 10 }, near, m.ms[1]),
      hubs: result("hubs", { asOf: year, group: null, limit: 12 }, h.rows, h.ms),
    });
  }
  return { lists, details, lastTime, maps };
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
      if (!file || !c || !ps || file.v !== FORMAT || (manifest && file.sha !== manifest.sha256)) return null;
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
