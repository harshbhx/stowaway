import type { Plan, Timing } from "./plan";
import type { TrailOp, TrailRead } from "./trail";

export type QueryName =
  | "watchlist"
  | "reveal"
  | "size_rule"
  | "neighbour_rule"
  | "routes_into"
  | "list_sources"
  | "search_species"
  | "search_place"
  | "species_path"
  | "spreads_like"
  | "near_border"
  | "whatif"
  | "close_route"
  | "capsule_info"
  | "seen_in"
  | "where_next"
  | "arrivals_of"
  | "species_card"
  | "fine_groups"
  | "hubs"
  | "route_chains"
  | "support_set";

export type Params = Record<string, unknown>;

export interface QueryResult<R = Record<string, unknown>> {
  name: string;
  query: string;
  params: Params;
  rows: R[];
  columns: string[];
  ms: number;
  /** computed ahead of time by the same query in Node (lib/precomputed.ts), not yet asked in this tab */
  precomputed?: boolean;
  /** computed ahead of time, then asked again in this tab and found the same */
  verified?: boolean;
}

/** Relate's plan for a query run under PROFILE, with the timing breakdown of that run (engine/plan.ts). */
export interface ProfiledResult<R = Record<string, unknown>> extends QueryResult<R> {
  plan: Plan;
  timing: Timing;
}

export interface Stage {
  stage: "manifest" | "open" | "download" | "places" | "species" | "indexes" | "routes" | "ready" | "cached";
  label: string;
  pct: number;
  /** why this tab builds the graph although the browser keeps one (another tab holds it) */
  note?: string;
}

export interface EngineInfo {
  version: string;
  storage: "browser storage (OPFS)" | "memory";
  places: number;
  species: number;
  records: number;
  sha256: string;
  builtAt: string;
  loadMs: number;
  fromCache: boolean;
  capsules: number[];
}

export type ToWorker =
  | { id: number; type: "init"; /** this browser has kept the graph before */ kept?: boolean }
  | { id: number; type: "routes"; asOf: number }
  | { id: number; type: "genome" }
  | { id: number; type: "seen"; place?: number }
  | { id: number; type: "query"; name: QueryName; params: Params; /** run under PROFILE and return Relate's plan */ profile?: boolean }
  | { id: number; type: "cypher"; text: string; params: Params; /** run under PROFILE and return Relate's plan */ profile?: boolean }
  | { id: number; type: "trail"; op: TrailOp }
  | { id: number; type: "trail_read"; name: TrailRead; params: Params }
  | { id: number; type: "stats" };

export type FromWorker =
  | { id: number; type: "progress"; stage: Stage }
  | { id: number; type: "ok"; result: unknown }
  | { id: number; type: "error"; error: string };

export interface Via {
  place: string;
  placeId: number;
  q: number;
  since: number;
}

export interface WatchRow {
  id: number;
  name: string;
  common: string | null;
  gbifKey: string | null;
  group: "plants" | "insects" | "other";
  fine: string;
  score: number;
  spread: number;
  firstSeen: number;
  possiblyNative: boolean;
  via: Via[];
}

/** GBIF evidence for one species in one place's country (queries/seen_in.cypher). */
export interface SeenRow {
  id: number;
  gbifKey: string | null;
  checked: boolean;
  records: number;
  scope: string | null;
  /** on the place's GRIIS checklist (results/griis.json), set by lib/lists.ts; not from the graph */
  griis?: boolean;
}

export interface SpeciesCard {
  id: number;
  name: string;
  common: string | null;
  gbifKey: string | null;
  group: "plants" | "insects" | "other";
  fine: string;
  spread: number;
  firstSeen: number | null;
  places: number[];
}

export interface SearchRow {
  id: number;
  name: string;
  common: string | null;
  group: string;
  /** the full-text index's relevance */
  score: number;
  places: number;
  firstSeen: number;
}

export interface WhereRow {
  id: number;
  name: string;
  subregion: string;
  lat: number;
  lon: number;
  score: number;
  via: Via[];
}

export interface Place {
  id: number;
  name: string;
  subregion: string;
  continent: string;
  lat: number;
  lon: number;
  iso2: string;
  /** true when GBIF's country counts are attached to this place */
  gbif?: boolean;
}

/** One species in a ranked list returned by queries/close_route.cypher. */
export interface ClosedRow {
  id: number;
  name: string;
  common: string | null;
  group: "plants" | "insects" | "other";
  score: number;
  possiblyNative: boolean;
}

/** queries/close_route.cypher: the place's list before and after one route is closed, inside one statement. */
export interface CloseRouteRow {
  /** routes closed: one per group that has a route from the place into the target */
  closed: number;
  /** routes put back at their learned strength before the statement ended: equals `closed` */
  restored: number;
  before: ClosedRow[];
  after: ClosedRow[];
}
