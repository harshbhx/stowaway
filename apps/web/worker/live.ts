// /api/live-score: the daily early-signals check, as a small JSON the judges and scorecard pages show.
//
// A job in a separate, private repo runs `stowaway score-live` every day and writes the whole results/live-score.json to
// the KV key "live-score" (the same namespace as the pulse, binding PULSE). This route reads that key and sends a
// short version of it: the headline, when it ran and the five best-ranked signals. If KV has nothing (or is down, or
// holds something that isn't the file), it sends the snapshot committed with the site, public/live-snapshot.json, which
// scripts/live-snapshot.mjs writes from results/live-score.json at build time. It never answers with a 5xx: the worst
// case is { available: false }, and the page then shows nothing.
import type { KV } from "./pulse";

export const LIVE_KEY = "live-score";

export interface LiveSignal {
  place: string;
  /** the name people use, with the Latin name in brackets when there is one */
  species: string;
  /** rank on the sealed list */
  rank: number;
  /** which sealed list: overall, plants, insects or other */
  list: string;
  /** the first GBIF record dated 2024 or later, "2026-03-02" */
  firstDate: string;
  /** GBIF's own search for these records */
  gbif: string;
}

export interface Live {
  available: true;
  /** where this answer came from: the daily job (KV) or the snapshot that shipped with the site */
  source: "daily" | "snapshot";
  /** when the check ran, ISO 8601 */
  ranAt: string;
  since: string;
  picksChecked: number;
  signals: number;
  alreadyPresent: number;
  best: LiveSignal[];
}

export type LiveAnswer = Live | { available: false };

const BEST = 5;
const GBIF = /^https:\/\/www\.gbif\.org\//;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const str = (x: unknown): x is string => typeof x === "string" && x.length > 0;

/** The five best-ranked signals: the lowest rank first; at the same rank the overall list, then the earlier record. */
function best(signals: unknown[]): LiveSignal[] | null {
  const rows: { s: Record<string, unknown>; list: string; rank: number }[] = [];
  for (const s of signals) {
    if (!isObj(s) || !num(s.rank) || !str(s.placeName) || !str(s.scientific) || !str(s.firstDate) || !str(s.gbifSearch) || !GBIF.test(s.gbifSearch)) continue;
    rows.push({ s, rank: s.rank, list: String(s.list ?? "overall") });
  }
  rows.sort((a, b) => a.rank - b.rank || Number(b.list === "overall") - Number(a.list === "overall") || String(a.s.firstDate).localeCompare(String(b.s.firstDate)) || String(a.s.placeName).localeCompare(String(b.s.placeName)));
  return rows.slice(0, BEST).map(({ s, rank, list }) => ({
    place: String(s.placeName),
    species: str(s.common) ? `${s.common} (${s.scientific})` : String(s.scientific),
    rank,
    list,
    firstDate: String(s.firstDate),
    gbif: String(s.gbifSearch),
  }));
}

/** The short version of results/live-score.json, or null when the value is not that file. */
export function slimLive(full: unknown, source: Live["source"]): Live | null {
  if (!isObj(full) || !isObj(full.headline) || !str(full.ranAt) || !Array.isArray(full.signals)) return null;
  const h = full.headline;
  if (!num(h.picksChecked) || !num(h.signals) || !num(h.alreadyPresent)) return null;
  const top = best(full.signals);
  if (!top || top.length === 0) return null;
  return { available: true, source, ranAt: full.ranAt, since: str(full.since) ? full.since : "2024-01-01", picksChecked: h.picksChecked, signals: h.signals, alreadyPresent: h.alreadyPresent, best: top };
}

/** A value that is already short (the snapshot file), checked; null when it is not. */
export function readLive(x: unknown, source: Live["source"]): Live | null {
  if (!isObj(x) || x.available !== true || !str(x.ranAt) || !num(x.picksChecked) || !num(x.signals) || !num(x.alreadyPresent) || !Array.isArray(x.best)) return null;
  const rows = x.best.filter((b): b is Record<string, unknown> => isObj(b) && str(b.place) && str(b.species) && num(b.rank) && str(b.firstDate) && str(b.gbif) && GBIF.test(b.gbif as string));
  if (rows.length === 0) return null;
  return { available: true, source, ranAt: x.ranAt, since: str(x.since) ? x.since : "2024-01-01", picksChecked: x.picksChecked, signals: x.signals, alreadyPresent: x.alreadyPresent, best: rows.map((b) => ({ place: String(b.place), species: String(b.species), rank: b.rank as number, list: String(b.list ?? "overall"), firstDate: String(b.firstDate), gbif: String(b.gbif) })) };
}

export interface LiveOptions {
  kv?: KV;
  /** the snapshot that shipped with the site, as the short JSON; null when it can't be read */
  snapshot: () => Promise<unknown>;
}

const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=300", "x-content-type-options": "nosniff" };

/** What to answer: the daily value from KV, else the snapshot, else { available: false }. Never throws. */
export async function liveAnswer(o: LiveOptions): Promise<LiveAnswer> {
  try {
    const raw = await o.kv?.get(LIVE_KEY);
    if (raw) {
      const live = slimLive(JSON.parse(raw), "daily");
      if (live) return live;
    }
  } catch {
    // KV down or a bad value: use the snapshot
  }
  try {
    const live = readLive(await o.snapshot(), "snapshot");
    if (live) return live;
  } catch {
    // no snapshot either
  }
  return { available: false };
}

export async function handleLive(req: Request, o: LiveOptions): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { allow: "GET, HEAD" } });
  const body = JSON.stringify(await liveAnswer(o));
  return new Response(req.method === "HEAD" ? null : body, { status: 200, headers: HEADERS });
}
