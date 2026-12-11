// The arrivals test's data, cut and blinded. Two layers keep hindsight out of everything the model sees:
//   time:  only first records dated up to the end of 2000, and the routes learned from 1991-2000 (routes-2000.json,
//          the same cutoff data the registered back-test used). Places with no record by 2000 are left out.
//   names: every species and place becomes a random opaque code (S + 5 digits, P + 3 digits) from a fixed seed. A
//          species keeps only its group (plants, insects, other); a place keeps only its continent and its world
//          sub-region (one of 12). No names, common names, GBIF keys, ids or coordinates.
// The code book (code -> index in core.json) stays on this side: the grader uses it to map answers back, and
// nothing the model sees is built from it except the codes themselves.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Core, RoutesFile } from "../../engine/graph";
import { rng } from "../placebo";

/** The forecast is made at the end of this year. */
export const CUTOFF = 2000;
/** ...and graded on first records in these years (inclusive). */
export const WINDOW: [number, number] = [2001, 2010];
/** The seed of the code assignment, so every run (and the dry run) uses the same codes. */
export const CODE_SEED = 20261211;

export interface BlindPlace {
  code: string;
  subregion: string;
  continent: string;
}
export interface BlindSpecies {
  code: string;
  group: string;
}
export interface BlindRoute {
  from: string;
  to: string;
  group: string;
  q: number;
  moved: number;
  eligible: number;
}
/** Everything a tool or a table may show, sorted by code (so even load order carries no information). */
export interface BlindData {
  cutoff: number;
  places: BlindPlace[];
  species: BlindSpecies[];
  /** [species code, place code, year], year <= cutoff, sorted by species then place code */
  records: [string, string, number][];
  routes: BlindRoute[];
}

/** Code <-> index in core.json. Never shown to the model. */
export interface CodeBook {
  placeCode: Map<number, string>;
  placeIndex: Map<string, number>;
  speciesCode: Map<number, string>;
  speciesIndex: Map<string, number>;
}

/** Distinct random codes: `count` draws without replacement from [lo, hi], zero-padded to `width` digits. */
function draw(count: number, lo: number, hi: number, rand: () => number): number[] {
  const pool = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  if (count > pool.length) throw new Error(`can't draw ${count} codes from ${pool.length}`);
  for (let k = 0; k < count; k++) {
    const j = k + Math.floor(rand() * (pool.length - k));
    [pool[k], pool[j]] = [pool[j], pool[k]];
  }
  return pool.slice(0, count);
}

/** Codes for every species and place with at least one first record up to the cutoff. Deterministic in the seed. */
export function makeCodeBook(core: Core, cutoff = CUTOFF, seed = CODE_SEED): CodeBook {
  const species = new Set<number>();
  const places = new Set<number>();
  for (const [t, r, y] of core.records) {
    if (y <= cutoff) {
      species.add(t);
      places.add(r);
    }
  }
  const rand = rng(seed);
  // places get P100-P999, species S10000-S99999: an example code with a leading zero (P012, S01234) is never real
  const pIdx = [...places].sort((a, b) => a - b);
  const pCodes = draw(pIdx.length, 100, 999, rand);
  const sIdx = [...species].sort((a, b) => a - b);
  const sCodes = draw(sIdx.length, 10000, 99999, rand);
  const book: CodeBook = { placeCode: new Map(), placeIndex: new Map(), speciesCode: new Map(), speciesIndex: new Map() };
  pIdx.forEach((i, k) => {
    const c = `P${pCodes[k]}`;
    book.placeCode.set(i, c);
    book.placeIndex.set(c, i);
  });
  sIdx.forEach((i, k) => {
    const c = `S${sCodes[k]}`;
    book.speciesCode.set(i, c);
    book.speciesIndex.set(c, i);
  });
  return book;
}

const byCode = <T extends { code: string }>(a: T, b: T) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0);

/** The cut, blinded data for one routes file (the real one, or the placebo's shuffled one). */
export function blindData(core: Core, routes: RoutesFile, book: CodeBook, cutoff = CUTOFF): BlindData {
  if (routes.asOf !== cutoff) throw new Error(`routes file is for ${routes.asOf}, not ${cutoff}`);
  const capsule = core.capsules.find((c) => c.year === cutoff);
  if (!capsule || capsule.routesUntil > cutoff) throw new Error(`the ${cutoff} routes must be learned from records up to ${cutoff} (capsule says ${capsule?.routesUntil})`);
  const places: BlindPlace[] = [...book.placeCode.entries()].map(([i, code]) => ({ code, subregion: core.regions[i][2], continent: core.regions[i][3] })).sort(byCode);
  const species: BlindSpecies[] = [...book.speciesCode.entries()].map(([i, code]) => ({ code, group: core.groups[core.taxa[i][2]] })).sort(byCode);
  const records: [string, string, number][] = [];
  for (const [t, r, y] of core.records) {
    if (y > cutoff) continue;
    records.push([book.speciesCode.get(t)!, book.placeCode.get(r)!, y]);
  }
  records.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const out: BlindRoute[] = [];
  for (const [a, b, g, q, moved, eligible] of routes.routes) {
    const from = book.placeCode.get(a);
    const to = book.placeCode.get(b);
    // a route from or to a place with no record by the cutoff carries no species: left out with the place
    if (!from || !to) continue;
    out.push({ from, to, group: core.groups[g], q, moved, eligible });
  }
  out.sort((x, y) => (x.to < y.to ? -1 : x.to > y.to ? 1 : x.group < y.group ? -1 : x.group > y.group ? 1 : y.q - x.q || (x.from < y.from ? -1 : 1)));
  return { cutoff, places, species, records, routes: out };
}

export function readCore(graphDir: string): Core {
  return JSON.parse(readFileSync(join(graphDir, "core.json"), "utf8")) as Core;
}

export function readRoutes(graphDir: string, year = CUTOFF): RoutesFile {
  return JSON.parse(readFileSync(join(graphDir, `routes-${year}.json`), "utf8")) as RoutesFile;
}
