import type { SeenRow, WatchRow } from "../engine/types";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** A watch list as CSV, with what it is and where the data came from in the first lines. */
export function watchListCsv(o: {
  place: string; asOf: string; group: string; rows: WatchRow[]; url: string;
  arrived?: Map<number, number> | null; windowEnd?: number; seen?: Map<number, SeenRow> | null;
}): string {
  const head = [
    `# STOWAWAY watch list: ${o.group} likely to be first recorded in ${o.place}, as of ${o.asOf}`,
    `# ${o.url}`,
    "# First records: FirstRecords v4.0 (Seebens & Renard Truong 2026), doi:10.5281/zenodo.18759840, CC BY 4.0",
    ...(o.seen ? ["# gbif_records_in_country: GBIF occurrence records for the country, https://www.gbif.org"] : []),
    "# A research tool, not advice. Limits: https://stowaway.byharsh.cv/docs/limits",
  ];
  const cols = ["rank", "scientific_name", "common_name", "group", "score", "places_recorded_in", "first_recorded", "strongest_routes", "gbif_key",
    ...(o.seen ? ["gbif_records_in_country"] : []), ...(o.arrived ? [`arrived_by_${o.windowEnd}`] : [])];
  const lines = o.rows.map((r, i) => {
    const via = [...r.via].sort((a, b) => b.q - a.q).slice(0, 3).map((v) => `${v.place} ${v.q.toFixed(3)}`).join("; ");
    return [i + 1, r.name, r.common ?? "", r.fine || r.group, r.score.toFixed(4), r.spread, r.firstSeen, via, r.gbifKey ?? "",
      ...(o.seen ? [o.seen.get(r.id)?.checked ? o.seen.get(r.id)!.records : "not checked"] : []),
      ...(o.arrived ? [o.arrived.get(r.id) ?? "no"] : [])].map(cell).join(",");
  });
  return [...head, cols.join(","), ...lines].join("\n") + "\n";
}

/** The shortlist as CSV. */
export function shortlistCsv(items: { name: string; common: string | null; place: string; as_of: number; note: string | null; added: string }[]): string {
  const head = [
    "# STOWAWAY shortlist: species chosen to watch for, by place",
    "# First records: FirstRecords v4.0 (Seebens & Renard Truong 2026), doi:10.5281/zenodo.18759840, CC BY 4.0",
  ];
  const lines = items.map((i) => [i.place, i.name, i.common ?? "", i.as_of === 2023 ? "today" : i.as_of, i.note ?? "", i.added.slice(0, 10)].map(cell).join(","));
  return [...head, "place,scientific_name,common_name,list_as_of,note,added", ...lines].join("\n") + "\n";
}

export function download(name: string, text: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
