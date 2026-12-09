// /feeds/<placeId>.xml and /feeds/all.xml: the early signals as Atom 1.0 feeds, for a biosecurity team's feed reader.
//
// An early signal is a sealed-forecast species with a GBIF record dated 2024 or later in that country and none before
// (see worker/live.ts). The daily job already writes the whole results/live-score.json to the KV key "live-score"; this
// route only reads it, builds the feed on request and lets the edge keep it for an hour. No new writes, no secrets, no
// personal data: the feed is the same public data the judges page shows.
import { LIVE_KEY } from "./live";
import type { KV } from "./pulse";

export const SITE = "https://stowaway.byharsh.cv";
/** The year the sealed lists were made from (records up to 2023), as the site's links name it. */
const SEALED_YEAR = 2023;
const GBIF = /^https:\/\/www\.gbif\.org\//;
const DAY = /^\d{4}-\d{2}-\d{2}/;

export const NOT_A_CONFIRMATION =
  "An early signal is not a confirmation: a GBIF record is a signal, not a confirmed first record, and the real grading of the sealed forecast is in the 2030s.";

export interface Signal {
  place: number;
  placeName: string;
  country: string;
  taxon: number;
  scientific: string;
  common: string | null;
  rank: number;
  list: string;
  firstDate: string;
  recordsSince2024: number | null;
  gbifSearch: string;
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const str = (x: unknown): x is string => typeof x === "string" && x.length > 0;
const int = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);

/** The signals in results/live-score.json, the ones that have everything a feed entry needs; null when it isn't that file. */
export function readSignals(full: unknown): { ranAt: string; signals: Signal[] } | null {
  if (!isObj(full) || !str(full.ranAt) || !Array.isArray(full.signals)) return null;
  const signals: Signal[] = [];
  for (const s of full.signals) {
    if (!isObj(s) || !int(s.place) || !str(s.placeName) || !int(s.taxon) || !str(s.scientific) || !int(s.rank) || !str(s.firstDate) || !DAY.test(s.firstDate)) continue;
    if (!str(s.gbifSearch) || !GBIF.test(s.gbifSearch)) continue;
    signals.push({
      place: s.place,
      placeName: s.placeName,
      country: str(s.country) ? s.country : "",
      taxon: s.taxon,
      scientific: s.scientific,
      common: str(s.common) ? s.common : null,
      rank: s.rank,
      list: str(s.list) ? s.list : "overall",
      firstDate: s.firstDate.slice(0, 10),
      recordsSince2024: typeof s.recordsSince2024 === "number" ? s.recordsSince2024 : null,
      gbifSearch: s.gbifSearch,
    });
  }
  return { ranAt: full.ranAt, signals };
}

/** Text for an XML text node or attribute: the five characters escaped, characters XML forbids dropped. */
export function esc(x: unknown): string {
  return String(x)
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const nice = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1] ?? "?"} ${iso.slice(0, 4)}`;
const stamp = (iso: string) => (iso.length > 10 ? iso : `${iso}T00:00:00Z`);
const LIST_NAME: Record<string, string> = { overall: "overall", plants: "plants", insects: "insects", other: "other-species" };

/** Newest first; at the same date, the better-ranked pick first. */
export function sortSignals(signals: Signal[]): Signal[] {
  return [...signals].sort((a, b) => b.firstDate.localeCompare(a.firstDate) || a.rank - b.rank || a.scientific.localeCompare(b.scientific) || a.place - b.place);
}

function entry(s: Signal): string {
  const name = s.common ? `${s.common} (${s.scientific})` : s.scientific;
  const list = LIST_NAME[s.list] ?? s.list;
  const records = s.recordsSince2024 != null ? ` GBIF holds ${s.recordsSince2024} record${s.recordsSince2024 === 1 ? "" : "s"} there since 2024.` : "";
  const text =
    `${name} is on STOWAWAY's sealed forecast for ${s.placeName}, rank ${s.rank} on the ${list} list (sealed from records up to ${SEALED_YEAR}), ` +
    `and GBIF now has a record from ${s.country ? `${s.placeName} (${s.country})` : s.placeName} dated ${nice(s.firstDate)}, with none before 2024.${records} ${NOT_A_CONFIRMATION}`;
  return [
    "  <entry>",
    `    <id>${esc(`tag:stowaway.byharsh.cv,2024:signal/${s.place}/${s.taxon}`)}</id>`,
    `    <title>${esc(`${name}: GBIF record in ${s.placeName}, ${nice(s.firstDate)}`)}</title>`,
    `    <link rel="alternate" type="text/html" href="${esc(`${SITE}/species?taxon=${s.taxon}&year=${SEALED_YEAR}`)}"/>`,
    `    <link rel="related" type="text/html" title="GBIF occurrence search" href="${esc(s.gbifSearch)}"/>`,
    `    <updated>${esc(stamp(s.firstDate))}</updated>`,
    `    <published>${esc(stamp(s.firstDate))}</published>`,
    `    <category term="${esc(s.list)}" label="${esc(`Sealed ${list} list, rank ${s.rank}`)}"/>`,
    `    <summary type="text">${esc(text)}</summary>`,
    `    <content type="text">${esc(text)}</content>`,
    "  </entry>",
  ].join("\n");
}

export interface FeedOptions {
  /** the place's id, or "all" */
  scope: number | "all";
  /** the place's name, when known */
  placeName?: string;
}

/** An Atom 1.0 document of the signals (already filtered to the scope), newest first. */
export function atomFeed(signals: Signal[], ranAt: string, o: FeedOptions): string {
  const rows = sortSignals(signals);
  const all = o.scope === "all";
  const name = o.placeName ?? rows[0]?.placeName ?? `place ${o.scope}`;
  const path = all ? "/feeds/all.xml" : `/feeds/${o.scope}.xml`;
  const title = all ? "STOWAWAY early signals, all places" : `STOWAWAY early signals: ${name}`;
  const sub = `${all ? "Foreign species" : `Foreign species for ${name}`} from STOWAWAY's sealed forecast (made from records up to ${SEALED_YEAR}) that have a GBIF record dated 2024 or later in that country, newest first. ${NOT_A_CONFIRMATION}`;
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">',
    `  <id>${esc(`tag:stowaway.byharsh.cv,2024:feed/${all ? "all" : o.scope}`)}</id>`,
    `  <title>${esc(title)}</title>`,
    `  <subtitle>${esc(sub)}</subtitle>`,
    `  <updated>${esc(ranAt)}</updated>`,
    `  <link rel="self" type="application/atom+xml" href="${esc(SITE + path)}"/>`,
    `  <link rel="alternate" type="text/html" href="${esc(all ? `${SITE}/scorecard` : `${SITE}/watch?place=${o.scope}&year=${SEALED_YEAR}&group=all`)}"/>`,
    "  <author><name>STOWAWAY</name><uri>https://stowaway.byharsh.cv</uri></author>",
    '  <generator uri="https://github.com/harshbhx/stowaway">STOWAWAY</generator>',
    '  <rights>Early signals from GBIF.org occurrence records; first records from FirstRecords v4.0 (CC BY 4.0).</rights>',
    ...rows.map(entry),
    "</feed>",
    "",
  ].join("\n");
}

export interface FeedDeps {
  kv?: KV;
  /** the places file shipped with the site (/graph/places.json); may fail */
  places: () => Promise<unknown>;
}

const FEED_HEADERS = {
  "content-type": "application/atom+xml; charset=utf-8",
  "cache-control": "public, max-age=3600, s-maxage=3600",
  "x-content-type-options": "nosniff",
};
const plain = (status: number, body: string, extra: Record<string, string> = {}) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...extra } });

/** The scope a path names, or null: /feeds/all.xml, /feeds/80.xml. */
export function feedScope(pathname: string): number | "all" | null {
  const m = /^\/feeds\/(all|[1-9]\d{0,5})\.xml$/.exec(pathname);
  return m ? (m[1] === "all" ? "all" : Number(m[1])) : null;
}

export async function handleFeed(req: Request, deps: FeedDeps): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return plain(405, "Method not allowed", { allow: "GET, HEAD" });
  const scope = feedScope(new URL(req.url).pathname);
  if (scope == null) return plain(404, "No such feed. Try /feeds/all.xml or /feeds/<place id>.xml.");
  let live: ReturnType<typeof readSignals> = null;
  try {
    const raw = await deps.kv?.get(LIVE_KEY);
    if (raw) live = readSignals(JSON.parse(raw));
  } catch {
    // KV down or a bad value: no feed yet
  }
  if (!live) return plain(503, "The daily early-signals check has not published yet. Try again later.", { "retry-after": "600" });
  let placeName: string | undefined;
  if (scope !== "all") {
    try {
      const places = await deps.places();
      const hit = Array.isArray(places) ? places.find((p) => isObj(p) && p.id === scope) : undefined;
      if (isObj(hit) && str(hit.name)) placeName = hit.name;
    } catch {
      // the signals still name their place
    }
  }
  const rows = scope === "all" ? live.signals : live.signals.filter((s) => s.place === scope);
  if (scope !== "all" && !placeName && rows.length === 0) return plain(404, "No such place.");
  const body = atomFeed(rows, live.ranAt, { scope, placeName });
  const headers: Record<string, string> = { ...FEED_HEADERS };
  const when = new Date(live.ranAt);
  if (!Number.isNaN(when.getTime())) headers["last-modified"] = when.toUTCString();
  return new Response(req.method === "HEAD" ? null : body, { status: 200, headers });
}
