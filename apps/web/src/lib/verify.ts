// Keeping the claim true. A page may show answers computed ahead of time (lib/precomputed.ts) while the tab's own
// graph builds or opens; once it is open, every such answer that was handed to a page is asked again, live, with the
// same code. If it matches, it is marked as checked in this tab; if not (it never should), the live answer replaces
// it, the page redraws, and the difference goes to the console.
import { answersRevision, cacheKey } from "../engine/cache";
import { engine } from "../engine/client";
import type { QueryResult } from "../engine/types";
import { TODAY, type FetchedList, type ListAsk } from "./lists";
import { compactDetails, compactList, compactMap, compactReveal, compactRules, compactSources, compactTrack } from "./precomputed";
import { computeReveal, lastTime, listSources, mapView, overview, overviewDetails, pageList, revealView, ruleLists, spainStory, type Details, type MapView, type Story, type Track } from "./views";

/** Mark a result as checked live in this tab (it was computed ahead of time). */
function checked(r: QueryResult | undefined) {
  if (!r) return;
  r.precomputed = false;
  r.verified = true;
}

/** The same answer, ignoring how long it took. */
const same = (a: unknown, b: unknown) => JSON.stringify(a, (k, v) => (k === "ms" || k === "seenMs" ? undefined : v)) === JSON.stringify(b, (k, v) => (k === "ms" || k === "seenMs" ? undefined : v));

let checking = false;
/** answers already checked, by view and argument */
const done = new Set<string>();
const once = (view: string, a: unknown) => {
  const k = `${view} ${cacheKey(view, a)}`;
  if (done.has(k)) return false;
  done.add(k);
  return true;
};

/** Ask live every precomputed answer handed out so far, and mark or replace each. Run by lib/warm.ts when the graph
 *  is open and quiet; the capsules' routes it needs load quietly. */
export async function verifySeeds(): Promise<void> {
  if (checking || !engine.info) return;
  checking = true;
  let changed = false;
  try {
    const redo = new Set<number>();
    // the overview hands out today's seeded list and routes itself (the same objects), so its places count too
    const shown = overview.seedsUsed();
    const lists: ListAsk[] = [...shown.map((place) => ({ place, year: TODAY, group: null, fine: null })), ...pageList.seedsUsed()];
    for (const a of lists) {
      if (!pageList.seeded(a) || !once("list", a)) continue;
      const seeded = pageList.peek(a)!;
      await engine.routes(a.year, { quiet: true });
      const live = await pageList.live(a);
      if (same(compactList(seeded, {}), compactList(live, {}))) {
        checked(seeded.result);
        checked(seeded.seen?.result);
      } else {
        console.warn("STOWAWAY: a precomputed list differs from the live one; showing the live one", a);
        pageList.replace(a, live);
        redo.add(a.place);
      }
      changed = true;
    }
    for (const place of new Set([...shown, ...overviewDetails.seedsUsed()])) {
      if (!overviewDetails.seeded(place) || !once("details", place)) continue;
      const seeded = overviewDetails.peek(place)! as Details;
      const live = await overviewDetails.live(place);
      if (same(compactDetails(seeded), compactDetails(live))) checked(seeded.result);
      else {
        console.warn("STOWAWAY: precomputed routes differ from the live ones; showing the live ones", place);
        overviewDetails.replace(place, live);
        redo.add(place);
      }
      changed = true;
    }
    for (const place of lastTime.seedsUsed()) {
      if (!lastTime.seeded(place) || !once("last time", place)) continue;
      const seeded = lastTime.peek(place)! as Track;
      await engine.routes(2000, { quiet: true });
      const live = await lastTime.live(place);
      if (!same(compactTrack(seeded), compactTrack(live))) {
        console.warn("STOWAWAY: a precomputed track record differs from the live one; showing the live one", place);
        lastTime.replace(place, live);
      }
      changed = true;
    }
    for (const a of mapView.seedsUsed()) {
      if (!mapView.seeded(a) || !once("map", a)) continue;
      const seeded = mapView.peek(a)! as MapView;
      await engine.routes(a.year, { quiet: true });
      const live = await mapView.live(a);
      if (same(compactMap(seeded), compactMap(live)) && same(seeded.hubs.rows, live.hubs.rows)) {
        checked(seeded.routes as unknown as QueryResult);
        checked(seeded.near as unknown as QueryResult);
        checked(seeded.hubs as unknown as QueryResult);
      } else {
        console.warn("STOWAWAY: a precomputed map differs from the live one; showing the live one", a);
        mapView.replace(a, live);
      }
      changed = true;
    }
    // the map's "Your list"
    for (const a of listSources.seedsUsed()) {
      if (!listSources.seeded(a) || !once("sources", a)) continue;
      const seeded = listSources.peek(a)!;
      const live = await listSources.live(a);
      if (same(compactSources(seeded), compactSources(live))) checked(seeded as unknown as QueryResult);
      else {
        console.warn("STOWAWAY: a precomputed map list differs from the live one; showing the live one", a);
        listSources.replace(a, live);
      }
      changed = true;
    }
    // the rules' lists and Reveal, from the live list and the live rules' lists (the lists above are checked first)
    const asks = new Map([...ruleLists.seedsUsed(), ...revealView.seedsUsed()].map((a) => [cacheKey("list", a), a]));
    for (const a of asks.values()) {
      const checkRules = ruleLists.seeded(a) && once("rules", a);
      const checkReveal = revealView.seeded(a) && once("reveal", a);
      if (!checkRules && !checkReveal) continue;
      await engine.routes(a.year, { quiet: true });
      const rules = await ruleLists.live(a);
      if (checkRules) {
        const seeded = ruleLists.peek(a)!;
        if (same(compactRules(seeded, {}), compactRules(rules, {}))) {
          checked(seeded.size.result);
          checked(seeded.neighbour.result);
        } else {
          console.warn("STOWAWAY: a precomputed rule list differs from the live one; showing the live one", a);
          ruleLists.replace(a, rules);
        }
      }
      if (checkReveal) {
        const seeded = revealView.peek(a)!;
        const live = await computeReveal(engine, a, await pageList.live(a), rules);
        if (same(compactReveal(seeded), compactReveal(live))) {
          checked(seeded.result);
          checked(seeded.rules.size);
          checked(seeded.rules.neighbour);
        } else {
          console.warn("STOWAWAY: a precomputed Reveal differs from the live one; showing the live one", a);
          revealView.replace(a, live);
        }
      }
      changed = true;
    }
    for (const show of spainStory.seedsUsed()) {
      if (!spainStory.seeded(show) || !once("story", show)) continue;
      const seeded = spainStory.peek(show)! as Story;
      const live = await spainStory.live(show);
      const ids = (st: Story) => ({ rows: st.rows.map((r) => r.id), arrived: [...st.arrived] });
      if (same(ids(seeded), ids(live))) seeded.precomputed = false;
      else {
        console.warn("STOWAWAY: the precomputed start-page story differs from the live one; showing the live one");
        spainStory.replace(show, live);
      }
      changed = true;
    }
    // the overview's first screen is made of a list and the routes: rebuilt from the live ones where they differed
    for (const place of redo) overview.replace(place, await overview.live(place));
  } finally {
    checking = false;
    if (changed) answersRevision.bump();
  }
}

/** Whether what a page shows was computed ahead of time and not yet checked here, or checked live in this tab. */
export function provenance(...results: (QueryResult | FetchedList["result"] | null | undefined)[]): "precomputed" | "verified" | null {
  const rs = results.filter((r): r is QueryResult => !!r);
  if (rs.some((r) => r.precomputed)) return "precomputed";
  if (rs.some((r) => r.verified)) return "verified";
  return null;
}
