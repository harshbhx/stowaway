/**
 * Display-only correction of four places' map points.
 *
 * The stored point (`lat`, `lon`, and `location` in the graph) of these four countries came from
 * the wrong piece of their outline in the pipeline's matching. The hashed store keeps the stored
 * values unchanged; the maps draw these four on the main landmass instead. Nothing the agent's
 * tools or Cypher queries return goes through here.
 */

export interface MapPlace { id: number; lat: number; lon: number }

/** [lon, lat] to draw, by place id. */
const MAIN_LAND: Record<number, { at: [number, number]; why: string }> = {
  86: { at: [2.35, 46.56], why: "France: stored point is French Guiana (4.0, -53.07)" },
  188: { at: [171.2, -43.7], why: "New Zealand: stored point is the subantarctic islands (-50.76, 166.12)" },
  80: { at: [-3.6, 40.2], why: "Spain: stored point is Ceuta, in Africa (35.89, -5.35)" },
  91: { at: [-2.57, 53.77], why: "United Kingdom: stored point is Northern Ireland (54.66, -6.47)" },
};

/** The [lon, lat] a map should draw for this place: the main landmass for the four corrected ids, else the stored point. */
export function mapPoint(place: MapPlace): [number, number] {
  return MAIN_LAND[place.id]?.at ?? [place.lon, place.lat];
}

/** True when the stored point of this place is not drawn (and distances measured from it are not trustworthy). */
export const hasCorrectedPoint = (id: number): boolean => id in MAIN_LAND;
