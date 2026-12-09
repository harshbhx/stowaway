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
import { fetchList, rankList, TODAY, type FetchedList, type ListAsk, type ListHost } from "./lists";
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
  /** foreign species recorded within 800 km and not yet here */
  near: number;
}

export interface Details { place: number; routes: RouteIn[]; near: number; result: QueryResult }

export async function computeDetails(host: ListHost, place: number): Promise<Details> {
  await host.routes(TODAY);
  const [r, n] = await Promise.all([
    host.query<RouteIn>("routes_into", { place, asOf: TODAY, limit: 200 }),
    host.query<{ id: number }>("near_border", { place, asOf: TODAY, km: 800, limit: 2000 }),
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
    host.query<NearRow>("near_border", { place, asOf: year, km: 800, limit: 10 }),
    hubs ? computeHubs(host, year) : Promise.resolve(null),
  ]);
  return { place, year, routes, near, hubs: h ?? ({ name: "hubs", query: "", params: {}, rows: [], columns: [], ms: 0 } as QueryResult<HubRow>) };
}

export const computeHubs = (host: ListHost, year: number) => host.query<HubRow>("hubs", { asOf: year, group: null, limit: 12 });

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
  });
}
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

/** Where a place's watch list comes from (the map's shading): each source place's share of the list's score. */
export const listSources = keep("list-sources", async (a: { place: number; year: number; group: string | null }): Promise<QueryResult<ListSourceRow>> => {
  await engine.routes(a.year);
  return engine.query<ListSourceRow>("list_sources", { place: a.place, asOf: a.year, limit: LIST_LEN, group: a.group });
});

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
