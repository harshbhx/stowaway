// The flat arm of the arrivals test: the same blinded records up to 2000 as three flat tables, queried with the
// existing query_table engine (../flat.ts), without the graph's links, learned routes or scores. Like a CSV export
// of the coded records, with each place's sub-region and continent copied onto its rows.
import { queryRows, type Row } from "../flat";
import type { BlindData } from "./blind";

export type ArrivalTables = Record<"places" | "species" | "first_records", Row[]>;

export const ARRIVAL_COLUMNS: Record<keyof ArrivalTables, string[]> = {
  places: ["place", "subregion", "continent"],
  species: ["species", "group"],
  first_records: ["species", "group", "place", "subregion", "continent", "year"],
};

export function flatTables(data: BlindData): ArrivalTables {
  const places = data.places.map((p) => ({ place: p.code, subregion: p.subregion, continent: p.continent }));
  const species = data.species.map((s) => ({ species: s.code, group: s.group }));
  const pl = new Map(data.places.map((p) => [p.code, p]));
  const gr = new Map(data.species.map((s) => [s.code, s.group]));
  const first_records = data.records.map(([s, p, year]) => ({ species: s, group: gr.get(s)!, place: p, subregion: pl.get(p)!.subregion, continent: pl.get(p)!.continent, year }));
  return { places, species, first_records };
}

export function flatTool(t: ArrivalTables) {
  return {
    name: "query_table",
    description:
      "Filter, sort, page and count rows of three flat tables: the coded records up to the end of 2000, without a graph's links, learned routes or scores.\n" +
      `- places (${t.places.length} rows): place, subregion, continent\n` +
      `- species (${t.species.length.toLocaleString("en-US")} rows): species, group (plants, insects or other)\n` +
      `- first_records (${t.first_records.length.toLocaleString("en-US")} rows, one per species per place): species, group, place, subregion, continent (of the place), year (the year the species was first recorded in that place as a foreign species; all 2000 or earlier)\n` +
      "where: every condition must hold. op is eq, ne, lt, lte, gt, gte, between (value [low, high], inclusive), in or not_in (a list of up to 1,000 values), or contains (case-insensitive text). " +
      "Without group_by: the matching rows (pick columns to keep them short), sorted by sort, at most limit (default 50, at most 200) from offset, with total_rows. " +
      "With group_by (one column): how many matching rows each value has, largest first, at most limit groups, with total_groups (the number of distinct values). " +
      "Results longer than about 9,000 characters are cut: pick fewer columns or page with offset.",
    input_schema: {
      type: "object" as const,
      properties: {
        table: { type: "string", enum: Object.keys(ARRIVAL_COLUMNS) },
        where: {
          type: "array",
          items: {
            type: "object",
            properties: {
              column: { type: "string" },
              op: { type: "string", enum: ["eq", "ne", "lt", "lte", "gt", "gte", "between", "in", "not_in", "contains"] },
              value: {},
            },
            required: ["column", "op", "value"],
          },
        },
        columns: { type: "array", items: { type: "string" } },
        group_by: { type: "string" },
        sort: { type: "object", properties: { column: { type: "string" }, desc: { type: "boolean" } }, required: ["column"] },
        limit: { type: "integer" },
        offset: { type: "integer" },
      },
      required: ["table"],
    },
  };
}

export const queryArrivalTable = (t: ArrivalTables, input: Record<string, unknown>) => queryRows(t, ARRIVAL_COLUMNS, input);
