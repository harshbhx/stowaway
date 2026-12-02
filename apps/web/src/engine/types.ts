export type QueryName =
  | "watchlist"
  | "reveal"
  | "size_rule"
  | "neighbour_rule"
  | "routes_into"
  | "search_species"
  | "search_place"
  | "species_path"
  | "spreads_like"
  | "near_border"
  | "whatif"
  | "capsule_info";

export type Params = Record<string, unknown>;

export interface QueryResult<R = Record<string, unknown>> {
  name: string;
  query: string;
  params: Params;
  rows: R[];
  columns: string[];
  ms: number;
}

export interface Stage {
  stage: "manifest" | "open" | "download" | "places" | "species" | "indexes" | "routes" | "ready" | "cached";
  label: string;
  pct: number;
}

export interface EngineInfo {
  version: string;
  storage: "browser storage (OPFS)" | "memory";
  nodes: number;
  relationships: number;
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
  | { id: number; type: "init" }
  | { id: number; type: "routes"; asOf: number }
  | { id: number; type: "genome" }
  | { id: number; type: "query"; name: QueryName; params: Params }
  | { id: number; type: "cypher"; text: string; params: Params };

export type FromWorker =
  | { id: number; type: "progress"; stage: Stage }
  | { id: number; type: "ok"; result: unknown }
  | { id: number; type: "error"; error: string };

export interface WatchRow {
  id: number;
  name: string;
  group: "plants" | "insects" | "other";
  score: number;
  spread: number;
  firstSeen: number;
  possiblyNative: boolean;
  via: { place: string; placeId: number; q: number; since: number }[];
}

export interface Place {
  id: number;
  name: string;
  subregion: string;
  continent: string;
  lat: number;
  lon: number;
  iso2: string;
}
