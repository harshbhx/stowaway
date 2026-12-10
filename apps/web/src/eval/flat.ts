// The "flat" arm of the agent evaluation: the same records the graph is built from (the exported core.json and
// seen.json), as four flat tables and one filter-and-count tool, without the graph's links, its learned routes
// or its scores. Like a spreadsheet or a CSV export: rows can be filtered, sorted, paged and counted by a column.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Core, SeenFile } from "../engine/graph";

export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export interface FlatTables {
  places: Row[];
  species: Row[];
  first_records: Row[];
  gbif_records: Row[];
}

const COLUMNS: Record<keyof FlatTables, string[]> = {
  places: ["place_id", "name", "subregion", "continent", "lat", "lon", "iso2"],
  species: ["species_id", "name", "common", "group", "taxa_group"],
  first_records: ["species_id", "species", "common", "group", "place_id", "place", "year"],
  gbif_records: ["species_id", "species", "place_id", "place", "occurrences"],
};

/** Build the tables from the graph's export (apps/web/public/graph). */
export function loadFlatTables(graphDir: string): FlatTables {
  const core = JSON.parse(readFileSync(join(graphDir, "core.json"), "utf8")) as Core;
  const seen = JSON.parse(readFileSync(join(graphDir, "seen.json"), "utf8")) as SeenFile;
  const places = core.regions.map(([id, name, subregion, continent, lat, lon, iso2]) => ({ place_id: id, name, subregion, continent, lat, lon, iso2 }));
  const species = core.taxa.map(([id, name, g, tg, common]) => ({ species_id: id, name, common: common || null, group: core.groups[g], taxa_group: core.taxaGroups[tg] }));
  const first_records = core.records.map(([t, r, year]) => ({
    species_id: species[t].species_id,
    species: species[t].name,
    common: species[t].common,
    group: species[t].group,
    place_id: places[r].place_id,
    place: places[r].name,
    year,
  }));
  const gbif_records = [...seen.rows, ...(seen.corrected ?? [])].map(([t, r, n]) => ({ species_id: species[t].species_id, species: species[t].name, place_id: places[r].place_id, place: places[r].name, occurrences: n }));
  return { places, species, first_records, gbif_records };
}

export const FLAT_TOOL = {
  name: "query_table",
  description:
    "Filter, sort, page and count rows of four flat tables: the same records STOWAWAY's graph is built from, without its links, learned routes or scores.\n" +
    "- places (267 rows): place_id, name, subregion, continent, lat, lon (the place's centre), iso2\n" +
    "- species (26,303 rows): species_id, name (scientific), common, group (insects, plants or other), taxa_group\n" +
    "- first_records (79,621 rows, one per species per place): species_id, species, common, group, place_id, place, year (the year the species was first recorded in that place as a foreign species)\n" +
    "- gbif_records: species_id, species, place_id, place, occurrences (GBIF's present-day occurrence records of the species in that place's country, for the species and places GBIF was checked for)\n" +
    "where: every condition must hold. op is eq, ne, lt, lte, gt, gte, between (value [low, high], inclusive), in or not_in (a list of up to 1,000 values), or contains (case-insensitive text). " +
    "Without group_by: the matching rows (pick columns to keep them short), sorted by sort, at most limit (default 50, at most 200) from offset, with total_rows. " +
    "With group_by (one column): how many matching rows each value has, largest first, at most limit groups, with total_groups (the number of distinct values). " +
    "Results longer than about 9,000 characters are cut: pick fewer columns or page with offset.",
  input_schema: {
    type: "object" as const,
    properties: {
      table: { type: "string", enum: Object.keys(COLUMNS) },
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

export class FlatError extends Error {}

interface Cond {
  column: string;
  op: string;
  value: unknown;
}

const lower = (v: unknown) => (typeof v === "string" ? v.toLowerCase() : v);

function test(cond: Cond): (row: Row) => boolean {
  const { column: c, op, value } = cond;
  if (op === "in" || op === "not_in") {
    if (!Array.isArray(value)) throw new FlatError(`${op} needs a list of values`);
    if (value.length > 1000) throw new FlatError(`${op} takes at most 1,000 values`);
    const set = new Set(value.map(lower));
    return op === "in" ? (r) => set.has(lower(r[c])) : (r) => !set.has(lower(r[c]));
  }
  if (op === "between") {
    if (!Array.isArray(value) || value.length !== 2) throw new FlatError("between needs [low, high]");
    const [lo, hi] = value as [number, number];
    return (r) => r[c] !== null && (r[c] as number) >= lo && (r[c] as number) <= hi;
  }
  if (op === "contains") {
    const v = String(value).toLowerCase();
    return (r) => r[c] !== null && String(r[c]).toLowerCase().includes(v);
  }
  const v = lower(value);
  switch (op) {
    case "eq":
      return (r) => lower(r[c]) === v;
    case "ne":
      return (r) => lower(r[c]) !== v;
    case "lt":
      return (r) => r[c] !== null && (r[c] as number) < (value as number);
    case "lte":
      return (r) => r[c] !== null && (r[c] as number) <= (value as number);
    case "gt":
      return (r) => r[c] !== null && (r[c] as number) > (value as number);
    case "gte":
      return (r) => r[c] !== null && (r[c] as number) >= (value as number);
    default:
      throw new FlatError(`unknown op ${op}: use eq, ne, lt, lte, gt, gte, between, in, not_in or contains`);
  }
}

const whole = (v: unknown, def: number, max: number, what: string) => {
  if (v === undefined || v === null) return def;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0) throw new FlatError(`${what} must be a whole number`);
  return Math.min(v, max);
};

/** Run one query_table call. */
export function queryTable(tables: FlatTables, input: Record<string, unknown>): unknown {
  return queryRows(tables as unknown as Record<string, Row[]>, COLUMNS, input);
}

/** query_table over any set of tables and their columns (the arrivals test's blinded tables use it too). */
export function queryRows(tables: Record<string, Row[]>, columns: Record<string, string[]>, input: Record<string, unknown>): unknown {
  const table = String(input.table ?? "");
  const cols = Object.hasOwn(columns, table) ? columns[table] : undefined;
  const names = Object.keys(columns);
  if (!cols) throw new FlatError(`no table ${table}: use ${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`);
  const known = (c: unknown, what: string) => {
    if (typeof c !== "string" || !cols.includes(c)) throw new FlatError(`${what} ${String(c)} is not a column of ${table}: ${cols.join(", ")}`);
    return c;
  };
  const where = Array.isArray(input.where) ? (input.where as Cond[]) : [];
  const tests = where.map((w) => {
    if (!w || typeof w !== "object") throw new FlatError("each where condition is {column, op, value}");
    known(w.column, "where column");
    return test(w);
  });
  const rows = tables[table].filter((r) => tests.every((t) => t(r)));
  const limit = whole(input.limit, 50, 200, "limit");
  const offset = whole(input.offset, 0, Number.MAX_SAFE_INTEGER, "offset");

  if (input.group_by !== undefined && input.group_by !== null) {
    const by = known(input.group_by, "group_by");
    const counts = new Map<Cell, number>();
    for (const r of rows) counts.set(r[by], (counts.get(r[by]) ?? 0) + 1);
    const groups = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
      .slice(offset, offset + limit)
      .map(([value, rowsWith]) => ({ [by]: value, rows: rowsWith }));
    return { table, total_rows: rows.length, total_groups: counts.size, groups };
  }

  const pick = Array.isArray(input.columns) && input.columns.length ? input.columns.map((c) => known(c, "column")) : cols;
  let sorted = rows;
  if (input.sort && typeof input.sort === "object") {
    const s = input.sort as { column?: unknown; desc?: unknown };
    const c = known(s.column, "sort column");
    const dir = s.desc === true ? -1 : 1;
    sorted = [...rows].sort((a, b) => {
      const x = a[c];
      const y = b[c];
      if (x === y) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }
  const page = sorted.slice(offset, offset + limit).map((r) => Object.fromEntries(pick.map((c) => [c, r[c]])));
  return { table, total_rows: rows.length, offset, rows: page };
}
