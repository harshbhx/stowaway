// Names for a turn's lookups, worked out from the rows its tools returned: which species and places they named, so a
// step card can say "Spain" where a tool was asked for place 80. Nothing here asks the graph anything.
import type { ChainsOut, ListSpecies, Named, NextOut, RouteRow } from "../../agent/a2ui";
import type { Step } from "../../agent/steps";
import type { TraceItem } from "./Trace";

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const done = (items: TraceItem[]): Step[] => items.flatMap((i) => (i.type === "step" && i.step.status === "done" && isObj(i.step.output) ? [i.step] : []));

/** Every species and place a turn's tools named, by id. */
export function namesIn(items: TraceItem[]): { species: Map<number, Named>; places: Map<number, string> } {
  const species = new Map<number, Named>();
  const places = new Map<number, string>();
  for (const s of done(items)) {
    const o = s.output as Record<string, unknown>;
    if (s.tool === "find_species" && Array.isArray(o.matches)) for (const m of o.matches as { species_id: number; name: string; common: string | null }[]) species.set(m.species_id, { name: m.name, common: m.common });
    if (s.tool === "find_place" && Array.isArray(o.matches)) for (const m of o.matches as { place_id: number; name: string }[]) places.set(m.place_id, m.name);
    if (s.tool === "watch_list" && Array.isArray(o.species))
      for (const x of o.species as ListSpecies[]) {
        species.set(x.id, { name: x.name, common: x.common });
        for (const v of x.rides_in_from ?? []) places.set(v.place_id, v.place);
      }
    if (s.tool === "where_next" && Array.isArray(o.places)) for (const p of o.places as NextOut["places"]) places.set(p.place_id, p.name);
    if (s.tool === "how_it_could_get_here" && Array.isArray(o.chains)) for (const c of o.chains as ChainsOut["chains"]) c.place_ids.forEach((id, i) => places.set(id, c.places[i]));
    if (s.tool === "route_evidence" && Array.isArray(o.routes)) for (const r of o.routes as RouteRow[]) places.set(r.from_place_id, r.from);
  }
  return { species, places };
}

/** "Spain", "as of 2000", "insects": a tool's input in words, with names from the turn where it has them. */
export function inputWords(step: Step, names: { species: Map<number, Named>; places: Map<number, string> }, placeName: (id: number) => string | undefined): string[] {
  const i = step.input;
  const words: string[] = [];
  const place = (id: unknown) => (typeof id === "number" ? names.places.get(id) ?? placeName(id) ?? `place ${id}` : null);
  const sp = (id: unknown) => {
    if (typeof id !== "number") return null;
    const n = names.species.get(id);
    return n ? n.common ?? n.name : `species ${id}`;
  };
  if (typeof i.name === "string") words.push(`“${i.name}”`);
  if (i.species_id !== undefined) words.push(sp(i.species_id)!);
  if (i.found_in_place_id !== undefined) words.push(`found in ${place(i.found_in_place_id)}`);
  if (i.place_id !== undefined) words.push(i.found_in_place_id !== undefined ? `${place(i.place_id)}'s list` : place(i.place_id)!);
  if (Array.isArray(i.from_place_ids) && i.from_place_ids.length) words.push(`from ${i.from_place_ids.map(place).join(", ")}`);
  if (Array.isArray(i.species_ids)) words.push(`${i.species_ids.length} species`);
  if (typeof i.as_of === "number") words.push(i.as_of === 2023 ? "today" : `as of ${i.as_of}`);
  if (typeof i.group === "string" && i.group !== "all") words.push(i.group);
  if (typeof i.view === "string") words.push(`${i.view} view`);
  if (typeof i.limit === "number") words.push(`top ${i.limit}`);
  return words.filter(Boolean);
}
