// What each app page asks the graph for, as one function per view, kept for the visit (engine/cache.ts). The page
// and the background loader (lib/warm.ts) ask through the same functions, so what was loaded in the background is
// exactly what the page draws, and a page opened again draws it in its first frame.
//
// Each view is computed by a `compute*` function on any graph host: the tab's engine, or the same graph in Node
// (engine/nodeHost.ts), which is how the answers in public/precomputed/ are made (src/precompute/). Before a view is
// first asked live, the place's precomputed file is fetched and seeds it, so a page can show the answer before the
// tab's own graph is open; the tab checks it live once it is (lib/verify.ts).
import { keep } from "../engine/cache";
import { engine } from "../engine/client";
import type { QueryResult, SpeciesCard, WatchRow, WhereRow } from "../engine/types";
import { fetchList, rankList, SHOW, TODAY, type FetchedList, type ListAsk, type ListHost } from "./lists";
import { NEAR_KM } from "./near";
import { LIST_LEN, type ListSourceRow } from "./listSources";
import { expandPlace, fetchPlace, fetchStory } from "./precomputed";

/* ------------------------------------------------------------------ the overview */
export interface RouteIn { id: number; name: string; group: string; q: number; moved: number; eligible: number }

export interface Overview {
  place: number;
  /** the place's list of today */
  list: FetchedList;
  /** today's routes into the place */
  routes: RouteIn[];
  /** foreign species recorded within NEAR_KM km and not yet here */
  near: number;
}

export interface Details { place: number; routes: RouteIn[]; near: number; result: QueryResult }

export async function computeDetails(host: ListHost, place: number): Promise<Details> {
  await host.routes(TODAY);
  const [r, n] = await Promise.all([
    host.query<RouteIn>("routes_into", { place, asOf: TODAY, limit: 200 }),
    host.query<{ id: number }>("near_border", { place, asOf: TODAY, km: NEAR_KM, limit: 2000 }),
  ]);
  return { place, routes: r.rows, near: n.rows.length, result: r as unknown as QueryResult };
}

export type Track = { place: number; hits: number; of: number } | { place: number; none: true };

/** How the place's list made with records up to 2000 did over 2001 to 2010. */
export async function computeLastTime(host: ListHost, place: number, list?: FetchedList): Promise<Track> {
  await host.routes(2000);
  const got = list ?? (await fetchList({ place, year: 2000, group: null }, host));
  const { ranked } = rankList(got.rows, got.seen);
  if (!ranked.length) return { place, none: true };
  const rev = await host.query<{ id: number }>("reveal", { place, asOf: 2000, ids: ranked.map((x) => x.id) });
  return { place, hits: rev.rows.length, of: ranked.length };
}

/* ------------------------------------------------------------------ the map of routes */
export interface MapRoute extends RouteIn { lat: number; lon: number }
export interface NearRow { id: number; name: string; group: string; km: number; near: string[] }
export interface HubRow { id: number; name: string; subregion: string; lat: number; lon: number; moved: number; reach: number }

export interface MapView {
  place: number;
  year: number;
  routes: QueryResult<MapRoute>;
  near: QueryResult<NearRow>;
  hubs: QueryResult<HubRow>;
}

/** The map's answer. `hubs: false` leaves out the stepping stones, which are the same for every place (the
 *  precomputed files keep them once, in common.json). */
export async function computeMap(host: ListHost, { place, year }: { place: number; year: number }, { hubs = true } = {}): Promise<MapView> {
  await host.routes(year);
  const [routes, near, h] = await Promise.all([
    host.query<MapRoute>("routes_into", { place, asOf: year, limit: 400 }),
    host.query<NearRow>("near_border", { place, asOf: year, km: NEAR_KM, limit: 10 }),
    hubs ? computeHubs(host, year) : Promise.resolve(null),
  ]);
  return { place, year, routes, near, hubs: h ?? ({ name: "hubs", query: "", params: {}, rows: [], columns: [], ms: 0 } as QueryResult<HubRow>) };
}

export const computeHubs = (host: ListHost, year: number) => host.query<HubRow>("hubs", { asOf: year, group: null, limit: 12 });

/* ------------------------------------------------------------------ the two simple rules, and Reveal */
/** A species' names and groups, as a list row carries them. */
export type Names = Pick<WatchRow, "name" | "common" | "gbifKey" | "group" | "fine">;

/** A species on one of the simple rules' lists, with its names. `count` is what the rule ranks by: the places it is
 *  recorded in (the size rule), or the places of the same world region it is recorded in (the neighbour rule). */
export interface RuleRow extends Names { id: number; count: number }

export interface RuleList { rows: RuleRow[]; result: QueryResult }

/** The two simple rules' top lists for one place, year and group: what the registered test compares the graph with
 *  (queries/size_rule.cypher, queries/neighbour_rule.cypher). */
export interface Rules { size: RuleList; neighbour: RuleList }

/** Names asked once per species in this visit (they never change). */
const knownNames = new Map<number, Names>();

/** The rules' lists, with the same parameters as the page's list. The queries return a species' id and scientific
 *  name; its everyday name and group come from `species_card`, asked once per species (`known` keeps them). */
export async function computeRules(host: ListHost, a: ListAsk, known: Map<number, Names> = knownNames): Promise<Rules> {
  const params = { place: a.place, asOf: a.year, limit: SHOW, group: a.group, fine: a.fine ?? null };
  const [size, neighbour] = await Promise.all([
    host.query<{ id: number; name: string; spread: number }>("size_rule", params),
    host.query<{ id: number; name: string; neighbours: number }>("neighbour_rule", params),
  ]);
  const ids = [...new Set([...size.rows, ...neighbour.rows].map((r) => r.id))].filter((id) => !known.has(id));
  const cards = await Promise.all(ids.map((taxon) => host.query<Names & { id: number }>("species_card", { taxon, asOf: a.year })));
  for (const c of cards) {
    const r = c.rows[0];
    if (r) known.set(r.id, { name: r.name, common: r.common, gbifKey: r.gbifKey, group: r.group, fine: r.fine });
  }
  const row = (id: number, name: string, count: number): RuleRow => ({ ...(known.get(id) ?? { name, common: null, gbifKey: null, group: "other", fine: "" }), id, count });
  return {
    size: { rows: size.rows.map((r) => row(r.id, r.name, r.spread)), result: size as unknown as QueryResult },
    neighbour: { rows: neighbour.rows.map((r) => row(r.id, r.name, r.neighbours)), result: neighbour as unknown as QueryResult },
  };
}

/** What Reveal shows for a past list: which of its species, and of each rule's list, were first recorded in the
 *  place in the ten years after, and when. */
export interface RevealView {
  /** the list's top species (as the page ranks them) that were, and the year */
  arrived: Map<number, number>;
  size: Map<number, number>;
  neighbour: Map<number, number>;
  /** the reveal query on the list, for the query strip */
  result: QueryResult;
  /** the same query on each rule's list */
  rules: { size: QueryResult; neighbour: QueryResult };
}

/** Reveal, from the list the page shows and the rules' lists: queries/reveal.cypher on each. */
export async function computeReveal(host: ListHost, a: ListAsk, list: FetchedList, rules: Rules): Promise<RevealView> {
  const { ranked } = rankList(list.rows, list.seen);
  const ask = (ids: number[]) => host.query<{ id: number; arrived: number }>("reveal", { place: a.place, asOf: a.year, ids });
  const [g, s, n] = await Promise.all([ask(ranked.map((r) => r.id)), ask(rules.size.rows.map((r) => r.id)), ask(rules.neighbour.rows.map((r) => r.id))]);
  const hits = (r: QueryResult<{ id: number; arrived: number }>) => new Map(r.rows.map((x) => [x.id, x.arrived]));
  return { arrived: hits(g), size: hits(s), neighbour: hits(n), result: g as unknown as QueryResult, rules: { size: s as unknown as QueryResult, neighbour: n as unknown as QueryResult } };
}

/* ------------------------------------------------------------------ kept for the page, seeded from the precomputed file */
/** Each place is seeded once, so every view hands out the same objects (lib/verify.ts marks them once checked). */
const seeding = new Map<number, Promise<unknown>>();
/** Fetch the place's precomputed answers (once) and seed every view below with them. Never throws. */
function seedFrom(place: number): Promise<unknown> {
  let p = seeding.get(place);
  if (!p) {
    p = seedOnce(place);
    seeding.set(place, p);
  }
  return p;
}
function seedOnce(place: number): Promise<unknown> {
  return fetchPlace(place).then((file) => {
    // none (yet): a later ask may try again
    if (!file) return void seeding.delete(place);
    const e = expandPlace(file);
    for (const [ask, list] of e.lists) pageList.seed(ask, list);
    overviewDetails.seed(place, e.details);
    lastTime.seed(place, e.lastTime);
    const today = e.lists.find(([a]) => a.year === TODAY && a.group === null)?.[1];
    if (today) overview.seed(place, { place, list: today, routes: e.details.routes, near: e.details.near });
    for (const m of e.maps) mapView.seed({ place, year: m.year }, m);
    for (const [ask, r] of e.rules) ruleLists.seed(ask, r);
    for (const [ask, r] of e.reveals) revealView.seed(ask, r);
    for (const [a, r] of e.sources) listSources.seed(a, r);
    gbifFew.set(place, e.few);
  });
}

/** Today's lists: the species GBIF holds 1 to 9 records of in the place's country, too few to set them aside. Not
 *  in the graph; they come with the place's precomputed file (lib/precomputed.ts says from where). */
const gbifFew = new Map<number, Map<number, number>>();
export const fewGbifRecords = (place: number): Map<number, number> | undefined => gbifFew.get(place);
const placeOf = (a: { place: number }) => seedFrom(a.place);

/** A place's list as the pages show it (its top rows, the set-aside ones and the possibly native ones): seeded from
 *  the precomputed file until the tab's graph answers. The agent asks fetchList, which is always live and whole. */
export const pageList = keep<ListAsk, FetchedList>("page-list", (p) => fetchList(p), { before: placeOf });

/** Today's routes into a place and what is close by: quick to ask, so a first visit shows them before the list. */
export const overviewDetails = keep("overview-details", (place: number) => computeDetails(engine, place), { before: seedFrom });

/** The overview's first screen: the list, the routes into the place and what is close by, as one answer. */
export const overview = keep(
  "overview",
  async (place: number): Promise<Overview> => {
    const [list, d] = await Promise.all([pageList.get({ place, year: TODAY, group: null }), overviewDetails.get(place)]);
    return { place, list, routes: d.routes, near: d.near };
  },
  { before: seedFrom },
);

export const lastTime = keep("last-time", (place: number) => computeLastTime(engine, place), { before: seedFrom });

export const mapView = keep("map", (a: { place: number; year: number }) => computeMap(engine, a), { before: placeOf });

const norm = (a: ListAsk): ListAsk => ({ place: a.place, year: a.year, group: a.group, fine: a.fine ?? null });

/** The simple rules' lists beside a place's list: seeded from the precomputed file until the tab's graph answers. */
const rulesKept = keep<ListAsk, Rules>("rules", (a) => computeRules(engine, a), { before: placeOf });
export const ruleLists = { ...rulesKept, get: (a: ListAsk) => rulesKept.get(norm(a)), peek: (a: ListAsk) => rulesKept.peek(norm(a)) };

/** Reveal for a past list, from the list the page shows and the rules' lists: seeded from the precomputed file, so it
 *  answers at once on a cold visit; asked live (and checked, lib/verify.ts) once the tab's graph is open. */
const revealKept = keep<ListAsk, RevealView>(
  "reveal",
  async (a) => {
    const [list, rules] = await Promise.all([pageList.get(a), ruleLists.get(a)]);
    return computeReveal(engine, a, list, rules);
  },
  { before: placeOf },
);
export const revealView = { ...revealKept, get: (a: ListAsk) => revealKept.get(norm(a)), peek: (a: ListAsk) => revealKept.peek(norm(a)) };

/** Where a place's watch list comes from (the map's "Your list"): each source place's share of the list's score. */
export async function computeListSources(host: ListHost, a: { place: number; year: number; group: string | null }): Promise<QueryResult<ListSourceRow>> {
  await host.routes(a.year);
  return host.query<ListSourceRow>("list_sources", { place: a.place, asOf: a.year, limit: LIST_LEN, group: a.group });
}

/** The map's "Your list": seeded from the precomputed file until the tab's graph answers (lib/verify.ts checks it). */
export const listSources = keep("list-sources", (a: { place: number; year: number; group: string | null }) => computeListSources(engine, a), { before: placeOf });

/* ------------------------------------------------------------------ one species */
export interface SpeciesView {
  taxon: number;
  year: number;
  card: SpeciesCard | null;
  rows: WhereRow[];
  result: QueryResult;
}

export const speciesView = keep("species", async ({ taxon, year }: { taxon: number; year: number }): Promise<SpeciesView> => {
  await engine.routes(year);
  const [c, w] = await Promise.all([
    engine.query<SpeciesCard>("species_card", { taxon, asOf: year }),
    engine.query<WhereRow>("where_next", { taxon, asOf: year, limit: 60 }),
  ]);
  return { taxon, year, card: c.rows[0] ?? null, rows: w.rows, result: w as unknown as QueryResult };
});

/* ------------------------------------------------------------------ the start page's story */
export const SPAIN = 80;

export interface Story {
  rows: WatchRow[];
  /** when each listed species was first recorded in Spain, within the ten years */
  arrived: Map<number, number>;
  ms: number;
  /** computed ahead of time (lib/precomputed.ts) and not yet asked again in this tab */
  precomputed?: boolean;
}

/** Spain's insect list made with the records up to 2000, its top `show`, and what was recorded by 2010: the start
 *  page's story, asked of the tab's graph or (scripts/precompute.mts) of the same graph in Node. */
export async function computeStory(host: ListHost, show: number): Promise<Story> {
  await host.routes(2000);
  const wl = await host.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects", fine: null });
  const top = wl.rows.filter((r) => !r.possiblyNative).slice(0, show);
  const rev = await host.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: top.map((r) => r.id) });
  return { rows: top, arrived: new Map(rev.rows.map((r) => [r.id, r.arrived])), ms: wl.ms + rev.ms };
}

/** The story, from the file made ahead of time until the tab's graph has answered it (lib/verify.ts). */
export const spainStory = keep("spain-2000", (show: number) => computeStory(engine, show), {
  before: (show) =>
    fetchStory().then((f) => {
      if (f && f.rows.length === show) spainStory.seed(show, { rows: f.rows, arrived: new Map(f.arrived), ms: f.ms, precomputed: true });
    }),
});
