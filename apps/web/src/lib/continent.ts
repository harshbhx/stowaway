// Which pick's strongest route starts on another continent than the place. A label only: it never changes a ranking.
// The strongest route is the source contributing most to the pick's score, as the graph score adds them up
// (queries/watchlist.cypher; pipeline/stowaway/beyond.py section C): weight times -log(1 - q), where the weight is 1
// if the species reached that source in the last 20 years and 0.3 if earlier, and q is capped as the pipeline caps it.
import type { Place, Via } from "../engine/types";

const RECENT_YEARS = 20;
const OLD_WEIGHT = 0.3;
const Q_CAP = 0.999;

/** The source region that contributes most to this species' score in the place, or null when no route contributes. */
export function strongestSource(via: Via[], asOf: number): Via | null {
  let best: Via | null = null;
  let top = 0;
  for (const v of via) {
    const c = (v.since > asOf - RECENT_YEARS ? 1 : OLD_WEIGHT) * -Math.log1p(-Math.min(Math.max(v.q, 0), Q_CAP));
    if (c > top) {
      top = c;
      best = v;
    }
  }
  return best;
}

/** Whether the strongest route into the place starts on another continent than the place's. */
export function routeFromAnotherContinent(via: Via[], asOf: number, place: Place | undefined, byId: Map<number, Place>): boolean {
  if (!place) return false;
  const s = strongestSource(via, asOf);
  const from = s && byId.get(s.placeId);
  return !!from && from.continent !== place.continent;
}

export const OTHER_CONTINENT_NOTE = "In the back-test, picks like this were recorded later at 3.8 per 100, against 10.0 when the route was on the same continent.";
