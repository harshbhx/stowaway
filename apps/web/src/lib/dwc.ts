// A watch list as a checklist in Darwin Core terms (the vocabulary national alien-species checklists such as GRIIS use),
// so it can be opened next to one. These are forecasts, not records: occurrenceStatus is "absent" on every row and
// `basis` says so. establishmentMeans is deliberately not written, because nothing here has been introduced yet.
// Taxon nodes carry a name, a common name, a GBIF key and a coarse group, but no kingdom, class, order or family, so
// those columns are left out rather than filled in.
import type { WatchRow } from "../engine/types";

export const DWC_BASIS = "forecast: not yet recorded here";

/** RFC 4180 quoting: a field with a comma, quote or line break is wrapped in quotes, and its quotes doubled. */
const q = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export interface DwcInput {
  /** the place's name, for `locality` */
  place: string;
  /** the place's ISO 3166-1 alpha-2 code, when it has one */
  iso2?: string | null;
  /** the year the list was made for (2023 is today's list) */
  year: number;
  /** "All species", "Insects", ... */
  group: string;
  rows: WatchRow[];
  /** the page this list came from, written as `references` */
  url?: string;
}

/** The checklist as CSV: one header line, one line per species in rank order. No comment lines, so any CSV reader takes it. */
export function dwcChecklistCsv(o: DwcInput): string {
  const withKey = o.rows.some((r) => r.gbifKey);
  const withCode = !!o.iso2;
  const cols: { name: string; get: (r: WatchRow, i: number) => unknown }[] = [
    { name: "taxonID", get: (r) => `stowaway:${r.id}` },
    { name: "scientificName", get: (r) => r.name },
    { name: "vernacularName", get: (r) => r.common ?? "" },
    ...(withKey ? [{ name: "taxonConceptID", get: (r: WatchRow) => (r.gbifKey ? `https://www.gbif.org/species/${r.gbifKey}` : "") }] : []),
    { name: "locality", get: () => o.place },
    ...(withCode ? [{ name: "countryCode", get: () => o.iso2 }] : []),
    { name: "occurrenceStatus", get: () => "absent" },
    { name: "stowawayRank", get: (_r: WatchRow, i: number) => i + 1 },
    { name: "stowawayScore", get: (r: WatchRow) => r.score.toFixed(4) },
    { name: "listYear", get: () => o.year },
    { name: "listGroup", get: () => o.group },
    { name: "possiblyNative", get: (r: WatchRow) => (r.possiblyNative ? "true" : "false") },
    { name: "basis", get: () => DWC_BASIS },
    ...(o.url ? [{ name: "references", get: () => o.url }] : []),
  ];
  const lines = o.rows.map((r, i) => cols.map((c) => q(c.get(r, i))).join(","));
  return [cols.map((c) => c.name).join(","), ...lines].join("\n") + "\n";
}

export const dwcFilename = (place: string, year: number, group: string) =>
  `stowaway-${place.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-darwin-core.csv`;
