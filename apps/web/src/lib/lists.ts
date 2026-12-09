// One place's watch list, as every page asks for it: the ranked rows, and for Today's list the GBIF
// evidence used to set aside species already recorded in that country. Shared by the watch list, the
// landing page's quick answer and the agent, so all three show the same list.
import { keep } from "../engine/cache";
import { engine } from "../engine/client";
import type { Params, QueryName, QueryResult, SeenRow, WatchRow } from "../engine/types";
// Correction layer (pipeline/stowaway/gbif_accepted.py): pairs the stored GBIF key missed because it was a synonym.
import correction from "../../../../results/gbif-accepted.json";
// Second check (pipeline/stowaway/griis.py): our species on the country's GRIIS checklist (Global Register of Introduced
// and Invasive Species, on GBIF), which can hold species GBIF has no occurrence record of. Suggested by Tim Adriaens.
import griis from "../../../../results/griis.json";
// When GBIF's occurrence counts were fetched (data/gbif/FETCHED.json, the date the store's evidence carries too).
import gbifFetched from "../../../../data/gbif/FETCHED.json";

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

/** The day GBIF's occurrence counts were checked, "2026-12-02". */
export const GBIF_CHECKED_ON: string = gbifFetched.fetchedAt.slice(0, 10);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-02" as "2 Dec 2026". */
export const dayLabel = (iso: string): string => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** What a GBIF badge says about when GBIF was asked. */
export const GBIF_CHECKED_LABEL = dayLabel(GBIF_CHECKED_ON);

/** A GRIIS checklist as a list shows it: where it is on GBIF and what to cite. */
export interface Checklist {
  dataset: string;
  title: string;
  doi: string | null;
  fetchedAt: string;
  url: string;
}
interface GriisPlace { place: string; dataset: string; title: string; doi: string | null; fetchedAt: string; ids: number[] }
const checklists = new Map<number, { info: Checklist; ids: Set<number> }>(
  Object.entries(griis.places as unknown as Record<string, GriisPlace>).map(([p, v]) => [Number(p), {
    info: { dataset: v.dataset, title: v.title, doi: v.doi, fetchedAt: v.fetchedAt, url: `https://www.gbif.org/dataset/${v.dataset}` },
    ids: new Set(v.ids),
  }]),
);
/** The place's GRIIS checklist, or null when GRIIS has none for it (or it is not one of our places whole). */
export const griisChecklist = (place: number): Checklist | null => checklists.get(place)?.info ?? null;
/** Whether this species is on the place's GRIIS checklist. The sealed 2023 forecasts do not use it (they are hashed). */
export const onGriis = (place: number, id: number): boolean => checklists.get(place)?.ids.has(id) ?? false;
/** What this revision of the GRIIS check was made from: a precomputed file made with another is not used (lib/precomputed.ts). */
export const CHECKS = `griis ${(griis as { date?: string }).date ?? ""}`;

export type Evidence = { rows: Map<number, SeenRow>; result: QueryResult; place?: number } | null;

/** "place:taxon" -> GBIF records under the accepted key, for pairs the corrected check sets aside. */
const corrected = new Map<string, number>(
  Object.entries(correction.setAside as Record<string, number[]>).flatMap(([p, ids]) => ids.map((id, i) => [`${p}:${id}`, (correction.records as Record<string, number[]>)[p][i]] as [string, number])),
);

/** Whether a later check (the corrected GBIF check, results/gbif-accepted.json, or the country's GRIIS checklist,
 *  results/griis.json) sets this species aside in this place. The sealed 2023 lists were made before them, so a live
 *  list can leave out a species they hold for this reason. */
export const setAsideByFix = (place: number, id: number): boolean => corrected.has(`${place}:${id}`) || onGriis(place, id);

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
    for (const x of s.rows) {
      if (!x.records && corrected.has(`${p.place}:${x.id}`)) rows.set(x.id, { ...x, records: corrected.get(`${p.place}:${x.id}`)! });
      if (onGriis(p.place, x.id)) rows.set(x.id, { ...(rows.get(x.id) ?? x), griis: true });
    }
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
  /** species that would have made the list, but GBIF holds records of them here or the country's GRIIS checklist lists them */
  there: WatchRow[];
  /** species flagged as possibly native to the place */
  natives: WatchRow[];
}

export function rankList(rows: WatchRow[] | null, seen: Evidence, show = SHOW, place = seen?.place): RankedList {
  const isThere = (r: WatchRow) => (seen?.rows.get(r.id)?.records ?? 0) > 0 || !!seen?.rows.get(r.id)?.griis || (seen !== null && (corrected.has(`${place}:${r.id}`) || onGriis(place as number, r.id)));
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
