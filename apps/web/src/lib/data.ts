import { useEffect, useState } from "react";
import type { Place } from "../engine/types";

const cache = new Map<string, Promise<unknown>>();
/** files that have arrived, so a page opened later draws them in its first frame instead of waiting a turn */
const arrived = new Map<string, unknown>();

export function fetchJson<T>(name: string): Promise<T> {
  if (!cache.has(name)) {
    cache.set(
      name,
      fetch(`${import.meta.env.BASE_URL}graph/${name}`).then(async (r) => {
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
        const v = await r.json();
        arrived.set(name, v);
        return v;
      }),
    );
  }
  return cache.get(name) as Promise<T>;
}

export function useJson<T>(name: string): T | null {
  const [v, setV] = useState<T | null>(() => (arrived.get(name) as T | undefined) ?? null);
  useEffect(() => {
    let live = true;
    fetchJson<T>(name).then((x) => live && setV(x)).catch(() => {});
    return () => {
      live = false;
    };
  }, [name]);
  return v;
}

export type PlaceRow = Place & { records: number };
export const usePlaces = () => useJson<PlaceRow[]>("places.json");
export const useMap = () => useJson<{ viewBox: string; land: string }>("map.json");

export interface Scorecard {
  prereg: { file: string; sha256: string };
  data: { source: string; doi: string; licence: string; records: number; species: number; places: number };
  years: Record<
    string,
    {
      year: number;
      role: string;
      window: [number, number];
      arrivals: number;
      chance_per_100: number;
      places: { id: number; name: string }[];
      methods: Record<"graph" | "size" | "neighbour", { p20: number; p100: number; auc: number; hits20: number; hits100: number; places: number }>;
      relate: { p20: number; p100: number; medianQueryMs: number; parityTop100Overlap: number };
      byGroup: Record<string, { graph: number | null; size: number | null; neighbour: number | null; places: number }>;
    }
  >;
  verdict: {
    result: "PASS" | "FAIL";
    rule: string;
    checks: { year: number; graph: number; size: number; neighbour: number; vsSize: number; vsNeighbour: number; passSize: boolean; passNeighbour: boolean }[];
  };
}
export const useScorecard = () => useJson<Scorecard>("scorecard.json");

type Interval = { mean: number; ci: [number, number] };
type Sign = { wins: number; ties: number; losses: number; p: number };
export interface Robustness {
  seed: number;
  years: number[];
  sensitivity: {
    grid: { SHRINK: number[]; OLD_WEIGHT: number[]; RECENT_YEARS: number[] };
    cells: { SHRINK: number; OLD_WEIGHT: number; RECENT_YEARS: number; pass: boolean; years: Record<string, { graph: number; vsSize: number; vsNeighbour: number; pass: boolean }> }[];
    passed: number;
    total: number;
    worst: Record<string, { vsSize: number; vsNeighbour: number }>;
  };
  uncertainty: Record<string, { graph: Interval; size: Interval; neighbour: Interval; vsSize: Interval; vsNeighbour: Interval; signVsSize: Sign; signVsNeighbour: Sign }>;
  placebo: Record<string, { real: number; placeboMean: number; placeboMax: number; runs: number; size: number; neighbour: number }>;
  ablations: Record<string, Record<string, number>>;
  breadth: Record<string, Record<string, { places: number; graph: number; size: number; neighbour: number; vsSize: number; vsNeighbour: number }>>;
  byContinent: Record<string, Record<string, { places: number; graph: number; size: number; neighbour: number }>>;
}
export const useRobustness = () => useJson<Robustness>("robustness.json");

export interface ForecastSeal {
  sha256: string;
  sealedOn: string;
  window: [number, number];
  lists: number;
  picks: number;
  places: number;
  store: string;
}
export const useForecastSeal = () => useJson<ForecastSeal>("forecast.json");

export const YEARS = [1980, 1990, 2000, 2010, 2023] as const;
export const yearLabel = (y: number) => (y === 2023 ? "Today" : String(y));
export const GROUP_LABEL: Record<string, string> = { plants: "Plants", insects: "Insects", other: "Other animals and more" };

/** Equirectangular projection into the 1000 x 500 map. */
export const project = (lat: number, lon: number): [number, number] => [((lon + 180) / 360) * 1000, ((90 - lat) / 180) * 500];

/** "2026-12-03" as people say it: "3 December 2026". */
export const longDate = (iso: string) =>
  new Date(iso.slice(0, 10) + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const fmt = (n: number, d = 1) => n.toLocaleString("en", { minimumFractionDigits: d, maximumFractionDigits: d });
