// "What if this route closed?": runs queries/close_route.cypher and sets the place's list before beside the list
// after. The query closes the route, re-ranks and puts the route back inside one statement; this file only
// reads its answer.
import { engine } from "../engine/client";
import type { CloseRouteRow, ClosedRow, Params, QueryName, QueryResult } from "../engine/types";
import { within } from "./within";

/** What the what-if needs from the engine: the page passes the worker engine, tests a graph built in Node. */
export interface CloseHost {
  routes(asOf: number): Promise<unknown>;
  query<R = Record<string, unknown>>(name: QueryName, params: Params): Promise<QueryResult<R>>;
}

/** How long the what-if may take, once the graph and the year's routes are in, before the visitor is told and can
 *  try again. */
export const WAIT = 60_000;

/** How many names of the list are compared. */
export const TOP = 10;

export interface Change {
  id: number;
  name: string;
  common: string | null;
  /** 1-based rank before and after; null = not in the compared list */
  before: number | null;
  after: number | null;
}

export interface Comparison {
  closed: number;
  restored: number;
  /** names that left the list */
  dropped: Change[];
  /** names that moved up, most places first (this includes names that came into the list) */
  up: Change[];
  /** names that moved down but stayed in the list */
  down: Change[];
  /** the names of either list, in their order before, then the names that came in */
  rows: Change[];
  unchanged: number;
}

const listOf = (rows: ClosedRow[], n: number) => rows.filter((r) => !r.possiblyNative).slice(0, n);

/** Compare the two lists, the first `n` names of each (possibly-native species are not in the list, as on the watch list). */
export function compare(r: CloseRouteRow, n = TOP): Comparison {
  const b = listOf(r.before, n);
  const a = listOf(r.after, n);
  const rankA = new Map(a.map((x, i) => [x.id, i + 1]));
  const rankB = new Map(b.map((x, i) => [x.id, i + 1]));
  const mk = (x: ClosedRow): Change => ({ id: x.id, name: x.name, common: x.common, before: rankB.get(x.id) ?? null, after: rankA.get(x.id) ?? null });
  const rows = [...b.map(mk), ...a.filter((x) => !rankB.has(x.id)).map(mk)];
  const both = rows.filter((c) => c.before !== null && c.after !== null);
  return {
    closed: r.closed,
    restored: r.restored,
    dropped: rows.filter((c) => c.before !== null && c.after === null),
    up: rows.filter((c) => c.after !== null && (c.before === null || c.after < c.before)).sort((x, y) => (y.before ?? n + 1) - y.after! - ((x.before ?? n + 1) - x.after!)),
    down: both.filter((c) => c.after! > c.before!),
    rows,
    unchanged: both.filter((c) => c.after === c.before).length,
  };
}

export interface Closed {
  result: QueryResult<CloseRouteRow>;
  row: CloseRouteRow;
}

/** Ask Relate what the place's list looks like if nothing could move from `from` into `place`. */
export async function closeRoute(p: { from: number; place: number; year: number; group: string | null }, host: CloseHost = engine, wait = WAIT): Promise<Closed> {
  // the graph opening and the year's routes loading are waited for (the button says so); the what-if itself has a limit
  await host.routes(p.year);
  const result = await within(
    host.query<CloseRouteRow>("close_route", { from: p.from, place: p.place, asOf: p.year, limit: 60, group: p.group, fine: null }),
    wait,
    `Relate didn't finish within ${wait / 1000} s: the graph in this tab is still busy with other work. Nothing was changed. Try again in a moment.`,
  );
  const row = result.rows[0];
  if (!row) throw new Error("No route from that place into this one was learned for that year, so there is nothing to close.");
  return { result, row };
}
