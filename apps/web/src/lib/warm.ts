// Background loading. The page the visitor is on asks first; once it has shown its answer, what they are likely to
// open next is asked for in quiet moments, one small job at a time: the sidebar's pages' code, this place's other
// pages, then the other years' routes and lists. A job starts only when no page is waiting on the graph
// and the graph has been quiet for a moment, so anything the visitor asks for goes ahead of it; nothing here shows
// on screen (route loads are quiet: no top line), and a job that fails is simply dropped.
import { engine } from "../engine/client";
import { fetchList, rankList, TODAY } from "./lists";
import { verifySeeds } from "./verify";
import { lastTime, listSources, mapView, overview, speciesView } from "./views";

/** A job: `graph` if it asks the graph anything; `heavy` if it can hold the graph for long (a capsule's routes,
 *  a list in another year): those wait until the visitor has stopped clicking for a while, too. */
type Job = { key: string; run: () => Promise<unknown>; graph: boolean; heavy: boolean };

/** How long the graph must have had nothing to do before a background job starts. */
const QUIET = 500;
/** How long the visitor must have left the page alone before a heavy job starts. */
const STILL = 3000;
let lastInput = 0;
if (typeof window !== "undefined") {
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"]) window.addEventListener(ev, () => (lastInput = performance.now()), { passive: true, capture: true });
}
const queue: Job[] = [];
/** jobs queued, running or done in this visit: each runs once */
const seen = new Set<string>();
let running = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const idle = (go: () => void) => {
  if (typeof requestIdleCallback === "function") requestIdleCallback(go, { timeout: 2000 });
  else setTimeout(go, 50);
};

function schedule(wait = 0) {
  if (running || timer || !queue.length || typeof window === "undefined") return;
  timer = setTimeout(() => {
    timer = null;
    idle(tick);
  }, wait);
}

function tick() {
  if (running || !queue.length) return;
  const job = queue[0];
  // a page is waiting on the graph, or was a moment ago: come back later
  if (job.graph && (!engine.info || engine.busy > 0 || performance.now() - engine.quietSince < QUIET)) return schedule(250);
  // the visitor is clicking around: a long job now could hold up their next answer
  if (job.heavy && performance.now() - lastInput < STILL) return schedule(500);
  queue.shift();
  running = true;
  job
    .run()
    .catch(() => seen.delete(job.key))
    .finally(() => {
      running = false;
      schedule(job.graph ? QUIET : 0);
    });
}

function later(key: string, run: () => Promise<unknown>, { graph = true, heavy = false } = {}) {
  if (seen.has(key)) return;
  seen.add(key);
  queue.push({ key, run, graph, heavy });
  schedule();
}
const heavy = { heavy: true };

let pages: (() => Promise<unknown>) | null = null;
/** The app registers how to fetch its pages' code (App.tsx), so it can be fetched before it is needed. */
export function preloadPagesWith(load: () => Promise<unknown>) {
  pages = load;
}

const TIGER_MOSQUITO = 6178;
let checks = 0;

/** A page has shown something more from the precomputed answers (a Reveal, another year's list): check it live once
 *  the graph is open and quiet, ahead of the background jobs (lib/verify.ts; cheap when there is nothing new). */
export function verifyLater() {
  const key = `verify ${++checks}`;
  seen.add(key);
  queue.unshift({ key, run: verifySeeds, graph: true, heavy: false });
  schedule();
}

/** Called by a page once it has shown its first answer, with the visitor's place: queue what comes next. A new place
 *  goes ahead of what was queued for the last one. */
export function warmAround(place: number | null) {
  // what was queued for another place and hasn't started yet gives way
  for (const j of queue.splice(0)) seen.delete(j.key);
  if (pages) later("pages", pages, { graph: false });
  // first, check live whatever was shown from the precomputed answers (each answer once; cheap when there is none)
  later(`verify ${++checks}`, verifySeeds);
  if (place != null) {
    // this place's other pages, as they open first: the overview, the watch list (the same list, its finer groups
    // and the panel for its top species, whose "spreads like" needs the spread profiles), the map
    later(`overview ${place}`, () => overview.get(place));
    later("fine groups", () => engine.query("fine_groups", {}));
    later(`map ${place} ${TODAY}`, () => mapView.get({ place, year: TODAY }));
    later(`sources ${place} ${TODAY}`, () => listSources.get({ place, year: TODAY, group: null }));
    later(`top species ${place}`, async () => {
      const got = await fetchList({ place, year: TODAY, group: null });
      const top = rankList(got.rows, got.seen).ranked[0];
      if (!top) return;
      await engine.query("species_path", { id: top.id });
      await engine.genome();
      await engine.query("spreads_like", { id: top.id, limit: 6 });
    }, heavy);
  }
  // the other years: the 2000 capsule first (the overview's "last time" and the start page's story use it)
  later("routes 2000", () => engine.routes(2000, { quiet: true }), heavy);
  if (place != null) later(`last time ${place}`, () => lastTime.get(place), heavy);
  later("species", () => speciesView.get({ taxon: TIGER_MOSQUITO, year: 2000 }), heavy);
  for (const y of [1990, 2010, 1980]) later(`routes ${y}`, () => engine.routes(y, { quiet: true }), heavy);
  if (place != null) {
    // then this place's map in 2000
    later(`map ${place} 2000`, () => mapView.get({ place, year: 2000 }), heavy);
    // this place's list of today by group, then its lists in the other years
    for (const g of ["insects", "plants", "other"]) later(`list ${place} ${TODAY} ${g}`, () => fetchList({ place, year: TODAY, group: g }), heavy);
    for (const y of [1990, 2010, 1980]) later(`list ${place} ${y}`, () => fetchList({ place, year: y, group: null }), heavy);
  }
}
