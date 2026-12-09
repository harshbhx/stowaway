// The watch bulletin: one printable page per place, made from the answers computed ahead of time (lib/precomputed.ts),
// so it appears at once and needs no graph. This file turns a list's rows into what the page prints, and reads the
// place's early signals from its Atom feed (worker/feeds.ts). Nothing here is sent anywhere.
import type { WatchRow } from "../engine/types";

export const BULLETIN_ROWS = 10;
export const SITE_URL = "https://stowaway.byharsh.cv";
export const DATA_VERSION = "FirstRecords v4.0";

export interface BulletinRow {
  rank: number;
  id: number;
  common: string | null;
  name: string;
  group: WatchRow["group"];
  /** the places it is already recorded in that have a route into this place, strongest first (at most 3) */
  alreadyIn: string[];
  /** how many places it is recorded in with a route into this place */
  routes: number;
}

export interface BulletinSource {
  place: string;
  /** how many of the printed species ride in on a route from here */
  species: number;
}

export const GROUP_NAME: Record<string, string> = { insects: "Insect", plants: "Plant", other: "Other" };

/** The top species and the places they would come from. `ranked` is the list as the pages rank it (already without
 *  the species set aside because GBIF holds records of them in the country). */
export function bulletinRows(ranked: WatchRow[], limit = BULLETIN_ROWS, sources = 6): { rows: BulletinRow[]; sources: BulletinSource[] } {
  const top = ranked.slice(0, limit);
  const rows = top.map((r, i): BulletinRow => ({
    rank: i + 1,
    id: r.id,
    common: r.common,
    name: r.name,
    group: r.group,
    alreadyIn: [...r.via].sort((a, b) => b.q - a.q || a.place.localeCompare(b.place)).slice(0, 3).map((v) => v.place),
    routes: r.via.length,
  }));
  // the places the printed species would ride in from: those on most of their routes, strongest first
  const tally = new Map<string, { species: number; q: number }>();
  for (const r of top) for (const v of r.via) {
    const t = tally.get(v.place) ?? { species: 0, q: 0 };
    t.species += 1;
    t.q += v.q;
    tally.set(v.place, t);
  }
  const out = [...tally.entries()]
    .sort((a, b) => b[1].species - a[1].species || b[1].q - a[1].q || a[0].localeCompare(b[0]))
    .slice(0, sources)
    .map(([place, t]) => ({ place, species: t.species }));
  return { rows, sources: out };
}

/* ------------------------------------------------------------------ early signals */
export interface Signals {
  /** when the daily check ran */
  ranAt: string | null;
  items: { title: string; link: string | null }[];
}

const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** An Atom feed's entries (worker/feeds.ts writes it), newest first as the feed has them; null when it isn't a feed. */
export function readSignalsFeed(xml: string): Signals | null {
  if (!/<feed[\s>]/.test(xml)) return null;
  const head = xml.split("<entry>")[0];
  const ranAt = /<updated>([^<]+)<\/updated>/.exec(head)?.[1] ?? null;
  const items = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => ({
    title: unesc(/<title>([^<]*)<\/title>/.exec(m[1])?.[1] ?? ""),
    link: /<link rel="related"[^>]*href="([^"]+)"/.exec(m[1])?.[1] ?? null,
  })).filter((i) => i.title);
  return { ranAt, items };
}

/** The place's early signals, or null when they can't be had (offline, no feed yet, the site's worker not there). */
export async function fetchSignals(place: number, fetcher: typeof fetch = fetch): Promise<Signals | null> {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 5000);
  try {
    const res = await fetcher(`/feeds/${place}.xml`, { signal: stop.signal });
    if (!res.ok || !/xml/.test(res.headers.get("content-type") ?? "")) return null;
    return readSignalsFeed(await res.text());
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** The address a reader can type: the place's short link for today's list of all species, else the list's own address. */
export function bulletinLink(place: number, year: number, group: string | null): string {
  return year === 2023 && !group ? `${SITE_URL}/s/${place}` : `${SITE_URL}/watch?place=${place}&year=${year}&group=${group ?? "all"}`;
}

export const bulletinHref = (place: number | null | undefined, year: number, group: string | null) =>
  `/bulletin?place=${place ?? ""}&year=${year}&group=${group ?? "all"}`;
