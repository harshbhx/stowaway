// Grading the arrivals test against what really arrived. A pick is a hit when the species has a FirstRecords first
// record in that place in 2001-2010. The answer's first N distinct species codes are its picks, in order; a list
// shorter than N, an unknown code or a species already recorded there by 2000 is a miss, so the denominator is
// always N per place: hits per 100 picks = 100 x hits / (N x places scored), pooled over places.
// This is the only module that reads records after 2000, and it runs after the model has answered.
import type { Core } from "../../engine/graph";
import { rng } from "../placebo";
import { CUTOFF, WINDOW, type CodeBook } from "./blind";

export interface Truth {
  /** place code -> species codes first recorded there in the window (only species with a code: recorded somewhere by the cutoff) */
  arrived: Map<string, Set<string>>;
  /** place code -> species codes recorded there by the cutoff */
  present: Map<string, Set<string>>;
}

export function truthFor(core: Core, book: CodeBook, places: string[], window = WINDOW, cutoff = CUTOFF): Truth {
  const want = new Map(places.map((c) => [book.placeIndex.get(c)!, c]));
  const arrived = new Map(places.map((c) => [c, new Set<string>()]));
  const present = new Map(places.map((c) => [c, new Set<string>()]));
  for (const [t, r, y] of core.records) {
    const p = want.get(r);
    if (p === undefined) continue;
    const s = book.speciesCode.get(t);
    if (!s) continue;
    if (y <= cutoff) present.get(p)!.add(s);
    else if (y >= window[0] && y <= window[1]) arrived.get(p)!.add(s);
  }
  return { arrived, present };
}

/** The species codes in an answer line, in order, each once. */
export function picksOf(line: string | null): string[] {
  if (!line) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of line.toUpperCase().matchAll(/\bS\d{5}\b/g)) {
    if (!seen.has(m[0])) {
      seen.add(m[0]);
      out.push(m[0]);
    }
  }
  return out;
}

export interface PlaceGrade {
  /** distinct codes given (before cutting at N) */
  given: number;
  /** picks graded: the first N distinct codes */
  picks: number;
  hits: number;
  /** hits among the first 20 picks */
  hits20: number;
  /** picks that are not a species code of this test */
  unknown: number;
  /** picks already recorded in the place by the cutoff */
  already: number;
  /** which ranks hit (1-based) */
  hit_ranks: number[];
}

export function gradePicks(picks: string[], place: string, truth: Truth, known: (code: string) => boolean, n: number): PlaceGrade {
  const top = picks.slice(0, n);
  const arrived = truth.arrived.get(place) ?? new Set<string>();
  const present = truth.present.get(place) ?? new Set<string>();
  const hit_ranks: number[] = [];
  let unknown = 0;
  let already = 0;
  top.forEach((s, i) => {
    if (!known(s)) unknown++;
    else if (present.has(s)) already++;
    else if (arrived.has(s)) hit_ranks.push(i + 1);
  });
  return { given: picks.length, picks: top.length, hits: hit_ranks.length, hits20: hit_ranks.filter((r) => r <= 20).length, unknown, already, hit_ranks };
}

/** Pooled hits per 100 picks over places, each place with a denominator of n (or 20 for the first-20 metric). */
export function per100(hits: number[], n: number): number {
  return hits.length ? (100 * hits.reduce((a, b) => a + b, 0)) / (n * hits.length) : 0;
}

/** Percentile bootstrap over places: the 95% interval of the pooled hits per 100 picks. Deterministic (seeded). */
export function bootstrapCI(hits: number[], n: number, draws = 10000, seed = 20261211): [number, number] {
  if (!hits.length) return [0, 0];
  const rand = rng(seed);
  const stats: number[] = [];
  for (let b = 0; b < draws; b++) {
    let sum = 0;
    for (let i = 0; i < hits.length; i++) sum += hits[Math.floor(rand() * hits.length)];
    stats.push((100 * sum) / (n * hits.length));
  }
  stats.sort((a, b) => a - b);
  return [stats[Math.floor(0.025 * draws)], stats[Math.min(draws - 1, Math.ceil(0.975 * draws) - 1)]];
}

/** Paired bootstrap over places of the difference a - b in hits per 100 picks (same places in both). */
export function pairedDiffCI(a: number[], b: number[], n: number, draws = 10000, seed = 20261212): { diff: number; ci95: [number, number] } {
  if (a.length !== b.length) throw new Error("paired arrays must have the same length");
  if (!a.length) return { diff: 0, ci95: [0, 0] };
  const d = a.map((x, i) => x - b[i]);
  const diff = per100(d, n);
  const [lo, hi] = bootstrapCI(d, n, draws, seed);
  return { diff, ci95: [lo, hi] };
}
