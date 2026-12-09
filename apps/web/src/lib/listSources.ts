// The map explains the watch list: each source place is shaded by how much of the list's score it supplies
// (queries/list_sources.cypher), not by its single strongest route, which for a small sample is mostly noise.
// Pure helpers only, so the page and the tests share them.

/** One row of queries/list_sources.cypher. */
export interface ListSourceRow {
  id: number; name: string; lat: number; lon: number;
  /** sum over the listed species it holds of -w * ln(1 - q): its share of the list's score */
  contribution: number;
  /** how many of the listed species are already in this place */
  species: number;
  /** the largest number of observed moves behind any route it sends */
  moves: number;
  /** its strongest single route, for reference */
  q: number;
}

/** A route that rests on fewer observed moves than this is marked "few records". */
export const FEW_MOVES = 3;
/** How long a list the map explains. */
export const LIST_LEN = 100;

export const fewRecords = (moved: number) => moved < FEW_MOVES;

/** What the map draws: strength is the contribution, so the shading, arcs and list all follow the list. */
export function sourceRoutes(rows: ListSourceRow[]): { from: number; q: number; label: string }[] {
  return rows
    .filter((r) => r.contribution > 0)
    .map((r) => ({ from: r.id, q: r.contribution, label: `holds ${r.species} species on your list` }));
}

/** Each source's share of the list's total contribution, 0 to 1. */
export function shares(rows: ListSourceRow[]): Map<number, number> {
  const total = rows.reduce((s, r) => s + r.contribution, 0) || 1;
  return new Map(rows.map((r) => [r.id, r.contribution / total]));
}
