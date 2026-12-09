// One place's watch list, as every page asks for it: the ranked rows, and for Today's list the GBIF
// evidence used to set aside species already recorded in that country. Shared by the watch list, the
// landing page's quick answer and the agent, so all three show the same list.
import { keep } from "../engine/cache";
import { engine } from "../engine/client";
import type { Params, QueryName, QueryResult, SeenRow, WatchRow } from "../engine/types";
// Correction layer (pipeline/stowaway/gbif_accepted.py): pairs the stored GBIF key missed because it was a synonym.
import correction from "../../../../results/gbif-accepted.json";

/** What a list needs from the engine. The page passes the worker engine; tests pass a graph built in Node. */
export interface ListHost {
  routes(asOf: number): Promise<unknown>;
  seen(place?: number): Promise<unknown>;
  query<R = Record<string, unknown>>(name: QueryName, params: Params): Promise<QueryResult<R>>;
}

export const TODAY = 2023;
export const SHOW = 20;
/** GBIF records in a country from which a species counts as already there and is set aside (pipeline/stowaway/
 *  config.py GBIF_MIN_RECORDS): fewer is treated as noise, so SEEN_IN holds only pairs with at least this many. */
export const GBIF_MIN_RECORDS = 10;

/** What a list says of a species GBIF holds a few records of in the country, too few to set it aside. */
export const fewNote = (n: number) => `GBIF holds ${n} ${n === 1 ? "record" : "records"} here, fewer than the ${GBIF_MIN_RECORDS} that would set it aside.`;

export type Evidence = { rows: Map<number, SeenRow>; result: QueryResult; place?: number } | null;

/** "place:taxon" -> GBIF records under the accepted key, for pairs the corrected check sets aside. */
const corrected = new Map<string, number>(
  Object.entries(correction.setAside as Record<string, number[]>).flatMap(([p, ids]) => ids.map((id, i) => [`${p}:${id}`, (correction.records as Record<string, number[]>)[p][i]] as [string, number])),
);

/** Whether the corrected GBIF check (results/gbif-accepted.json) sets this species aside in this place. The sealed
 *  2023 lists were made before the correction, so a live list can leave out a species they hold for this reason. */
export const setAsideByFix = (place: number, id: number): boolean => corrected.has(`${place}:${id}`);

export interface FetchedList {
  rows: WatchRow[];
  result: QueryResult;
  seen: Evidence;
}

export interface ListAsk {
  place: number;
  year: number;
  group: string | null;
  fine?: string | null;
}

/** Ask Relate for a place's list. Today's list asks for more rows: some turn out to be in the country already, per GBIF. */
async function ask(p: ListAsk, host: ListHost): Promise<FetchedList> {
  const today = p.year === TODAY;
  await host.routes(p.year);
  const r = await host.query<WatchRow>("watchlist", { place: p.place, asOf: p.year, limit: today ? 140 : 60, group: p.group, fine: p.fine ?? null });
  let seen: Evidence = null;
  if (today) {
    await host.seen(p.place);
    const s = await host.query<SeenRow>("seen_in", { place: p.place, ids: r.rows.map((x) => x.id) });
    const rows = new Map(s.rows.map((x) => [x.id, x]));
    for (const x of s.rows) if (!x.records && corrected.has(`${p.place}:${x.id}`)) rows.set(x.id, { ...x, records: corrected.get(`${p.place}:${x.id}`)! });
    seen = { rows, result: s as unknown as QueryResult, place: p.place };
  }
  return { rows: r.rows, result: r as unknown as QueryResult, seen };
}

// In the page, a list asked for once in a visit is kept: going back to a place, a year or a group is instant.
const kept = keep<ListAsk, FetchedList>("list", (p) => ask(p, engine));
const norm = (p: ListAsk): ListAsk => ({ place: p.place, year: p.year, group: p.group, fine: p.fine ?? null });

export function fetchList(p: ListAsk, host: ListHost = engine): Promise<FetchedList> {
  return host === engine ? kept.get(norm(p)) : ask(p, host);
}

/** A list already fetched in this visit, without asking: lets a page draw it in its first frame. */
export const peekList = (p: ListAsk): FetchedList | undefined => kept.peek(norm(p));

export interface RankedList {
  /** the list itself: not possibly native, not already recorded in the country */
  ranked: WatchRow[];
  /** species that would have made the list, but GBIF already holds records of them here */
  there: WatchRow[];
  /** species flagged as possibly native to the place */
  natives: WatchRow[];
}

export function rankList(rows: WatchRow[] | null, seen: Evidence, show = SHOW, place = seen?.place): RankedList {
  const isThere = (r: WatchRow) => (seen?.rows.get(r.id)?.records ?? 0) > 0 || (seen !== null && corrected.has(`${place}:${r.id}`));
  const all = (rows ?? []).filter((r) => !r.possiblyNative);
  const ranked = all.filter((r) => !isThere(r)).slice(0, show);
  const cut = ranked.length ? all.findIndex((r) => r.id === ranked[ranked.length - 1].id) : all.length;
  return {
    ranked,
    there: all.slice(0, cut + 1).filter(isThere),
    natives: (rows ?? []).filter((r) => r.possiblyNative && !isThere(r)).slice(0, 40),
  };
}

/** A visitor's country from the browser's language setting (e.g. en-IN), without asking anyone. */
export function localeCountry(): string | null {
  const langs = typeof navigator === "undefined" ? [] : [...(navigator.languages ?? []), navigator.language];
  for (const l of langs) {
    const m = /^[a-z]{2,3}-([A-Z]{2})\b/i.exec(l ?? "");
    if (m) return m[1].toUpperCase();
  }
  return null;
}

/** The best-recorded place with this country code (several islands share a code with their country). */
export function placeForCountry<P extends { id: number; iso2: string; records: number }>(places: P[], iso2: string | null): P | null {
  if (!iso2) return null;
  return places.filter((p) => p.iso2 === iso2).sort((a, b) => b.records - a.records)[0] ?? null;
}
