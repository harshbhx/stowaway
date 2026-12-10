// How solid is a pick: the fewest first records whose removal would drop a species off a place's watch list.
//
// queries/watchlist.cypher scores a species 1 - prod(1 - q)^w over the places it is already recorded in that have a
// route into the place, so -ln(1 - score) is a sum with one term per first record (queries/support_set.cypher reads
// the terms off the graph). Taking a record away takes away its term and changes nothing else on the list: another
// species' score reads only its own records, and the routes stay as they were learned. So the k records whose
// removal lowers the score most are the k largest terms, and the smallest set that drops the species is found by
// removing the largest first until it falls below the list's cutoff. One more way off the list is the
// possibly-native flag: a widespread, long-known species with no record left in the place's world region is set
// apart. Both ways are checked, so the set returned is the smallest there is (supportSet's comment says why).
import { engine } from "../engine/client";
import type { QueryResult, WatchRow } from "../engine/types";
import { fetchList, rankList, SHOW, type FetchedList, type ListAsk, type ListHost } from "./lists";

/** One first record of the species, as queries/support_set.cypher returns it. */
export interface SupportRecord {
  placeId: number;
  place: string;
  year: number;
  /** its place is in the list's world region (the possibly-native flag reads this) */
  inSubregion: boolean;
  /** the route from its place into the list's place, for the species' group; null where none was learned */
  q: number | null;
  moved: number | null;
  eligible: number | null;
  /** 1 if the record is from the last 20 years before the list's year, else 0.3 */
  w: number;
  /** -w * ln(1 - q): its part of -ln(1 - score); 0 where there is no route */
  term: number;
}

/** A species on the list, as far as the ranking needs it. */
export interface Ranked {
  id: number;
  name: string;
  common: string | null;
  score: number;
}

/** Where the species ends up once a set of its records is taken away. */
export type After =
  /** still ranked: its 1-based place on the list; `atLeast` when it falls past the rows the list was ranked with */
  | { kind: "ranked"; rank: number; atLeast: boolean; score: number }
  /** flagged possibly native here: no record left in the world region, and widespread and long known */
  | { kind: "native" }
  /** no record left in a place with a route in: the watch list no longer holds it at all */
  | { kind: "unrouted" };

export interface Evidence {
  placeId: number;
  place: string;
  year: number;
  q: number;
  moved: number | null;
  eligible: number | null;
  w: number;
  term: number;
  /** its share of -ln(1 - score), 0 to 1 */
  share: number;
}

export type Fragility = "rests on 1 record" | "rests on 2 records" | "rests on 3 records" | "rests on 4 records" | "broad";

export interface Support {
  id: number;
  /** 1-based rank on the list now */
  rank: number;
  score: number;
  /** how many make the list (20 on the site) */
  show: number;
  /** the species it has to fall below to leave the list: number `show` once it is taken out; null when the list is shorter */
  cutoff: (Ranked & { rank: number }) | null;
  /** every first record that has a route into the place, largest part of the score first */
  evidence: Evidence[];
  /** all its first records up to the list's year, with a route or not */
  records: number;
  /** the fewest records whose removal drops it off the list, largest part first */
  set: SupportRecord[];
  /** where it goes without them */
  after: After;
  /** how the set drops it: its score falls below the cutoff, or the possibly-native flag sets it apart */
  how: "score" | "native" | "unrouted";
  label: Fragility;
  /** ms Relate took for the records, and for the whole answer */
  ms: { query: number; total: number };
  result: QueryResult<SupportRecord> | null;
}

/** "rests on 1 record" ... "rests on 4 records" for sets of 1 to 4, "broad" for 5 or more (docs: How solid is a pick?). */
export const BROAD = 5;
export const fragility = (n: number): Fragility => (n >= BROAD ? "broad" : (`rests on ${n} ${n === 1 ? "record" : "records"}` as Fragility));

/** The score and flag queries/watchlist.cypher gives a species with exactly these first records. */
export function rescore(records: SupportRecord[], asOf: number): { score: number; possiblyNative: boolean; routed: boolean } {
  let lq = 0;
  let first = Infinity;
  let inSub = 0;
  for (const r of records) {
    lq -= r.term;
    first = Math.min(first, r.year);
    if (r.inSubregion) inSub += 1;
  }
  const spread = records.length;
  return {
    score: 1 - Math.exp(lq) + 0.000001 * spread,
    possiblyNative: spread >= 5 && first <= asOf - 50 && inSub === 0,
    routed: records.some((r) => r.q !== null),
  };
}

/** Its place among `others` (the list in order, without it): one more than the species ranked above it. */
function place(others: Ranked[], score: number, id: number): number {
  let above = 0;
  for (const o of others) if (o.score > score || (o.score === score && o.id < id)) above += 1;
  return above + 1;
}

export interface SupportInput {
  id: number;
  asOf: number;
  /** its first records, from queries/support_set.cypher */
  records: SupportRecord[];
  /** the list's species in its order (not possibly native, not set aside), this one included */
  ranked: Ranked[];
  /** the list holds every species the query ranks; false when it stopped at a limit, so species below the last are unknown */
  complete: boolean;
  show?: number;
}

/** Without these records, where does the species go? */
export function without(input: SupportInput, out: Set<SupportRecord>): After {
  const left = input.records.filter((r) => !out.has(r));
  const s = rescore(left, input.asOf);
  if (!s.routed) return { kind: "unrouted" };
  if (s.possiblyNative) return { kind: "native" };
  const others = input.ranked.filter((r) => r.id !== input.id);
  const rank = place(others, s.score, input.id);
  // past the last species the list was ranked with, others not fetched could sit above it
  return { kind: "ranked", rank, atLeast: !input.complete && rank > others.length, score: s.score };
}

const drops = (a: After, show: number) => a.kind !== "ranked" || a.rank > show;

/**
 * The smallest set of the species' first records whose removal drops it off the top `show`.
 *
 * Why the set is the smallest: without the possibly-native flag, removing any k records lowers the score by their
 * terms, and every k records lower the tie-break (one millionth per place) by the same amount, so no k records lower
 * it more than the k largest terms; the first k at which those drop it is the fewest that can. The flag can drop it
 * too, but only once every record in the world region is gone (F), and removing more records never makes the flag
 * more likely (fewer places, a later first record), so any set that drops it that way holds F, and F alone does.
 * Removing every routed record always drops it (the list no longer holds it). The answer is the smaller of the two.
 */
export function supportSet(input: SupportInput): Omit<Support, "ms" | "result"> {
  const show = input.show ?? SHOW;
  const rank = input.ranked.findIndex((r) => r.id === input.id) + 1;
  if (rank === 0) throw new Error("that species is not on this list");
  const me = input.ranked[rank - 1];
  const others = input.ranked.filter((r) => r.id !== input.id);
  const routed = input.records.filter((r) => r.q !== null);
  const total = routed.reduce((s, r) => s + r.term, 0);
  const evidence: Evidence[] = routed.map((r) => ({ placeId: r.placeId, place: r.place, year: r.year, q: r.q!, moved: r.moved, eligible: r.eligible, w: r.w, term: r.term, share: total > 0 ? r.term / total : 0 }));

  // largest term first (the query's own order, kept for ties)
  const order = [...routed].sort((a, b) => b.term - a.term);
  let set: SupportRecord[] = order;
  let after: After = { kind: "unrouted" };
  for (let k = 1; k <= order.length; k++) {
    const a = without(input, new Set(order.slice(0, k)));
    if (drops(a, show)) {
      set = order.slice(0, k);
      after = a;
      break;
    }
  }
  const region = input.records.filter((r) => r.inSubregion);
  if (region.length && region.length < set.length) {
    const a = without(input, new Set(region));
    if (drops(a, show)) {
      set = [...region].sort((x, y) => y.term - x.term || x.year - y.year);
      after = a;
    }
  }
  return {
    id: input.id,
    rank,
    score: me.score,
    show,
    cutoff: others.length >= show ? { ...others[show - 1], rank: show } : null,
    evidence,
    records: input.records.length,
    set,
    after,
    how: after.kind === "ranked" ? "score" : after.kind,
    label: fragility(set.length),
  };
}

/** The list order supportSet needs, from a fetched list: the species ranked (not possibly native, not set aside). */
export function rankedOf(got: FetchedList, place: number, limit: number): { ranked: Ranked[]; complete: boolean } {
  const all = rankList(got.rows, got.seen, Number.MAX_SAFE_INTEGER, place).ranked;
  // the query stops at its limit; when a possibly-native species made it in, every other one is above it
  const complete = got.rows.length < limit || got.rows.some((r: WatchRow) => r.possiblyNative);
  return { ranked: all.map((r) => ({ id: r.id, name: r.name, common: r.common, score: r.score })), complete };
}

export interface SupportHost extends ListHost {}

/** How many rows lib/lists.ts asks the watch list for (its `ask`). */
export const listLimit = (year: number) => (year === 2023 ? 140 : 60);

/** How solid is this pick on this list? Its records from Relate (one query, anchored on the species), the list from
 *  lib/lists.ts (already fetched on the watch list page). */
export async function howSolid(ask: ListAsk, id: number, host: SupportHost = engine, show = SHOW): Promise<Support> {
  const t0 = performance.now();
  const got = await fetchList(ask, host);
  const { ranked, complete } = rankedOf(got, ask.place, listLimit(ask.year));
  const r = await host.query<SupportRecord>("support_set", { taxon: id, place: ask.place, asOf: ask.year });
  const s = supportSet({ id, asOf: ask.year, records: r.rows, ranked, complete, show });
  return { ...s, ms: { query: r.ms, total: performance.now() - t0 }, result: r };
}
