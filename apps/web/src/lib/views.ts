// What each app page asks the graph for, as one function per view, kept for the visit (engine/cache.ts). The page
// and the background loader (lib/warm.ts) ask through the same functions, so what was loaded in the background is
// exactly what the page draws, and a page opened again draws it in its first frame.
import { keep } from "../engine/cache";
import { engine } from "../engine/client";
import type { QueryResult, SpeciesCard, WatchRow, WhereRow } from "../engine/types";
import { fetchList, rankList, TODAY, type FetchedList } from "./lists";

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

/** Today's routes into a place and what is close by: quick to ask, so a first visit shows them before the list. */
export const overviewDetails = keep("overview-details", async (place: number) => {
  await engine.routes(TODAY);
  const [r, n] = await Promise.all([
    engine.query<RouteIn>("routes_into", { place, asOf: TODAY, limit: 200 }),
    engine.query<{ id: number }>("near_border", { place, asOf: TODAY, km: 800, limit: 2000 }),
  ]);
  return { place, routes: r.rows, near: n.rows.length };
});

/** The overview's first screen: the list, the routes into the place and what is close by, as one answer. */
export const overview = keep("overview", async (place: number): Promise<Overview> => {
  const [list, d] = await Promise.all([fetchList({ place, year: TODAY, group: null }), overviewDetails.get(place)]);
  return { place, list, routes: d.routes, near: d.near };
});

export type Track = { place: number; hits: number; of: number } | { place: number; none: true };

/** How the place's list made with records up to 2000 did over 2001 to 2010. */
export const lastTime = keep("last-time", async (place: number): Promise<Track> => {
  await engine.routes(2000);
  const got = await fetchList({ place, year: 2000, group: null });
  const { ranked } = rankList(got.rows, got.seen);
  if (!ranked.length) return { place, none: true };
  const rev = await engine.query<{ id: number }>("reveal", { place, asOf: 2000, ids: ranked.map((x) => x.id) });
  return { place, hits: rev.rows.length, of: ranked.length };
});

/* ------------------------------------------------------------------ the map of routes */
export interface MapRoute extends RouteIn { lat: number; lon: number }
export interface NearRow { id: number; name: string; group: string; km: number; near: string[] }
export interface HubRow { id: number; name: string; subregion: string; moved: number; reach: number }

export interface MapView {
  place: number;
  year: number;
  routes: QueryResult<MapRoute>;
  near: QueryResult<NearRow>;
  hubs: QueryResult<HubRow>;
}

export const mapView = keep("map", async ({ place, year }: { place: number; year: number }): Promise<MapView> => {
  await engine.routes(year);
  const [routes, near, hubs] = await Promise.all([
    engine.query<MapRoute>("routes_into", { place, asOf: year, limit: 400 }),
    engine.query<NearRow>("near_border", { place, asOf: year, km: 800, limit: 10 }),
    engine.query<HubRow>("hubs", { asOf: year, group: null, limit: 12 }),
  ]);
  return { place, year, routes, near, hubs };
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

/** Spain's insect list made with the records up to 2000, its top five, and what was recorded by 2010. */
export const spainStory = keep("spain-2000", async (show: number) => {
  await engine.routes(2000);
  const wl = await engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects", fine: null });
  const top = wl.rows.filter((r) => !r.possiblyNative).slice(0, show);
  const rev = await engine.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: top.map((r) => r.id) });
  return { rows: top, arrived: new Map(rev.rows.map((r) => [r.id, r.arrived])), ms: wl.ms + rev.ms };
});
