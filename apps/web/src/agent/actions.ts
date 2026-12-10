// The agent's actions: tools that change something or hand the person something. A what-if that writes
// and deletes a sighting inside one Relate transaction, the shortlist, a CSV, and a link to a view.
import type { QueryResult } from "../engine/types";
import { watchListCsv } from "../lib/csv";
import { fetchList, rankList, TODAY } from "../lib/lists";
import { asOf, CAPSULES, GROUPS, group, limit, placeId, q, speciesId, ToolError, trace, type ToolDef, type TraceQuery } from "./tools";

export const ACTION_TOOLS: ToolDef[] = [
  {
    name: "what_if",
    kind: "action",
    title: "Run a what-if on the graph",
    description:
      "Suppose a species were found in one more place: write that sighting, re-score a place's watch list and delete the sighting again, all inside one Relate transaction. Shows how the species' rank on that list would change. Use it for questions like 'if X turns up in Thailand, how worried should India be?'",
    input_schema: {
      type: "object",
      properties: {
        species_id: { type: "integer" },
        found_in_place_id: { type: "integer", description: "where the hypothetical new record is" },
        place_id: { type: "integer", description: "the place whose watch list to re-score" },
        as_of: { type: "integer", enum: [...CAPSULES] },
      },
      required: ["species_id", "found_in_place_id", "place_id"],
    },
    async run(input, { host }) {
      const queries: TraceQuery[] = [];
      const taxon = await speciesId(host, input);
      const at = await placeId(host, input, "found_in_place_id");
      const place = await placeId(host, input);
      const year = asOf(input);
      await host.routes(year);
      // every candidate, possibly native ones too, so both rankings count the same species
      const before = await q<{ id: number; score: number }>(host, "watchlist", { place, asOf: year, limit: 5000, group: null, fine: null }, queries);
      const after = await q<{ ranked: { id: number; name: string; score: number }[] }>(host, "whatif", { taxon, at, place, asOf: year, limit: 200 }, queries);
      const rank = (rows: { id: number; score: number }[]) => {
        const sorted = [...rows].sort((a, b) => b.score - a.score);
        const i = sorted.findIndex((r) => r.id === taxon);
        return i < 0 ? null : { rank: i + 1, score: Number(sorted[i].score.toFixed(3)) };
      };
      const ranked = after.rows[0]?.ranked ?? [];
      // the statement deleted its own sighting: check the graph holds no hypothetical record
      const left = await host.cypher<{ n: number }>("MATCH ()-[x:RECORDED_IN {confidence: 'hypothetical'}]->() RETURN count(x) AS n");
      queries.push(trace(left as unknown as QueryResult));
      return {
        output: {
          species_id: taxon,
          hypothetical_record_in: at,
          place_id: place,
          as_of: year,
          ranked_among: "every foreign species not yet recorded in the place, all groups",
          before: rank(before.rows) ?? "not ranked: no route from where it is",
          after: rank(ranked) ?? "not in the top 200",
          hypothetical_records_left_in_graph: left.rows[0]?.n ?? 0,
        },
        queries,
      };
    },
  },
  {
    name: "add_to_shortlist",
    kind: "action",
    title: "Add to the shortlist",
    description: "Add a species to the person's own shortlist for a place: the few species they have decided to watch for. Only do this when the person asks for it.",
    input_schema: {
      type: "object",
      properties: { species_id: { type: "integer" }, place_id: { type: "integer" }, as_of: { type: "integer", enum: [...CAPSULES] }, note: { type: "string", description: "why, in a few words" } },
      required: ["species_id", "place_id"],
    },
    async run(input, { host, shortlist }) {
      const queries: TraceQuery[] = [];
      const taxon = await speciesId(host, input);
      const place = await placeId(host, input);
      const year = asOf(input);
      const sp = await host.cypher<{ name: string; common: string | null }>("MATCH (t:Taxon {id: $id}) RETURN t.name AS name, t.common AS common", { id: taxon });
      queries.push(trace(sp as unknown as QueryResult));
      const pl = await host.cypher<{ name: string }>("MATCH (r:Region {id: $id}) RETURN r.name AS name", { id: place });
      queries.push(trace(pl as unknown as QueryResult));
      if (!sp.rows.length) throw new ToolError(`no species with id ${taxon}`);
      if (!pl.rows.length) throw new ToolError(`no place with id ${place}`);
      const note = typeof input.note === "string" && input.note.trim() ? input.note.trim().slice(0, 200) : null;
      const items = shortlist.add({ species_id: taxon, name: sp.rows[0].name, common: sp.rows[0].common, place_id: place, place: pl.rows[0].name, as_of: year, note, added: new Date().toISOString() });
      return { output: { added: sp.rows[0].name, place: pl.rows[0].name, shortlist_size: items.length }, queries };
    },
  },
  {
    name: "remove_from_shortlist",
    kind: "action",
    title: "Remove from the shortlist",
    description: "Remove a species from the person's shortlist for a place.",
    input_schema: { type: "object", properties: { species_id: { type: "integer" }, place_id: { type: "integer" } }, required: ["species_id", "place_id"] },
    async run(input, { host, shortlist }) {
      const items = shortlist.remove(await speciesId(host, input), await placeId(host, input));
      return { output: { shortlist_size: items.length }, queries: [] };
    },
  },
  {
    name: "view_shortlist",
    kind: "read",
    title: "Read the shortlist",
    description: "The person's shortlist: species they have chosen to watch for, by place, with their notes.",
    input_schema: { type: "object", properties: {} },
    async run(_input, { shortlist }) {
      return { output: { items: shortlist.list() }, queries: [] };
    },
  },
  {
    name: "export_csv",
    kind: "action",
    title: "Prepare a CSV",
    description: "Prepare a place's watch list as a CSV file the person can save, with the routes behind each species and the data's credits.",
    input_schema: {
      type: "object",
      properties: { place_id: { type: "integer" }, as_of: { type: "integer", enum: [...CAPSULES] }, group: { type: "string", enum: ["all", ...GROUPS] }, limit: { type: "integer", description: "at most 100 (default 20)" } },
      required: ["place_id"],
    },
    async run(input, { host, baseUrl, offer }) {
      const queries: TraceQuery[] = [];
      const place = await placeId(host, input);
      const year = asOf(input);
      const g = group(input);
      const got = await fetchList({ place, year, group: g }, host);
      queries.push(trace(got.result));
      if (got.seen) queries.push(trace(got.seen.result));
      const { ranked } = rankList(got.rows, got.seen, limit(input, 20, 100));
      const pl = await host.cypher<{ name: string }>("MATCH (r:Region {id: $id}) RETURN r.name AS name", { id: place });
      queries.push(trace(pl as unknown as QueryResult));
      const name = pl.rows[0]?.name ?? String(place);
      const what = g ? g[0].toUpperCase() + g.slice(1) : "All species";
      const url = `${baseUrl}/watch?place=${place}&year=${year}&group=${g ?? "all"}`;
      const text = watchListCsv({ place: name, asOf: year === TODAY ? "today" : String(year), group: what, rows: ranked, url, seen: got.seen?.rows, placeId: place });
      const filename = `stowaway-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${year}-${(g ?? "all")}.csv`;
      offer?.({ kind: "download", label: `Save ${name}'s list as CSV`, filename, text });
      return { output: { filename, rows: ranked.length, ...(offer ? { offered_to_the_person: true } : { csv: text }) }, queries };
    },
  },
  {
    name: "open_view",
    kind: "action",
    title: "Point to a view",
    description: "Give the person a link to the view on the STOWAWAY site that shows what you found: a place's watch list (optionally with what really arrived), one species' next places, or the routes into a place.",
    input_schema: {
      type: "object",
      properties: {
        view: { type: "string", enum: ["watch", "species", "routes"] },
        place_id: { type: "integer" },
        species_id: { type: "integer" },
        as_of: { type: "integer", enum: [...CAPSULES] },
        group: { type: "string", enum: ["all", ...GROUPS] },
        reveal: { type: "boolean", description: "watch view only, past years only: show what really arrived" },
        label: { type: "string", description: "button text, e.g. \"Open India's list\"" },
      },
      required: ["view"],
    },
    async run(input, { host, baseUrl, offer }) {
      const year = asOf(input);
      const p = new URLSearchParams();
      const view = String(input.view);
      if (view === "watch" || view === "routes") p.set("place", String(await placeId(host, input)));
      if (view === "species") p.set("taxon", String(await speciesId(host, input)));
      p.set("year", String(year));
      if (view === "watch") p.set("group", group(input) ?? "all");
      if (view === "watch" && input.reveal === true && year !== TODAY) p.set("reveal", "1");
      if (!["watch", "species", "routes"].includes(view)) throw new ToolError("view must be watch, species or routes");
      const href = `${baseUrl}/${view}?${p}`;
      offer?.({ kind: "open", label: typeof input.label === "string" && input.label ? input.label.slice(0, 60) : "Open this view", href });
      return { output: { href }, queries: [] };
    },
  },
];
