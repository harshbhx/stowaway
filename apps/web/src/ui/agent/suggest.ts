// What to ask: the examples an empty conversation opens with (each says what it will show), and the follow-ups after an
// answer, built from the rows that answer's tools returned (the place it was about, the species at the top of its
// list), so each one is a question the graph can answer next. And the visitor's place, added to a question that names
// none, so "what's coming next?" is about somewhere.
import { findPlace, parse, type PlaceName } from "../../agent/planner";
import { the } from "../../lib/names";
import { dataModelOf, surfaceFor, validate, type Named } from "../../agent/a2ui";
import type { TraceItem } from "./Trace";

export type ExampleKind = "list" | "check" | "map" | "whatif";
export interface Example { q: string; shows: string; tools: string[]; kind: ExampleKind }

/** Three questions that each show a different side of the agent, for the visitor's place. */
export function examplesFor(place: string, claude: boolean): Example[] {
  const p = the(place);
  return [
    { q: `What should ${p} watch for next?`, shows: `A ranked list for ${p} with the routes behind each species, and the graph it stands on`, tools: ["watch_list", "route_evidence"], kind: "list" },
    { q: "Was the insect list for Spain in 2000 right?", shows: "The list the graph made with nothing after 2000, checked against what Spain recorded by 2010, misses left in", tools: ["watch_list", "what_arrived"], kind: "check" },
    claude
      ? { q: "If the brown marmorated stink bug had reached Italy by 2010, how worried should France have been?", shows: "A what-if written into the 2010 graph and rolled back in one Relate transaction: France's list before and after", tools: ["find_species", "what_if"], kind: "whatif" }
      : { q: "Where will the brown marmorated stink bug turn up next?", shows: "A map of the places it could be recorded next, with the routes into the first", tools: ["find_species", "where_next"], kind: "map" },
  ];
}

/** Shorter questions, as chips under the examples. */
export function moreFor(place: string, claude: boolean): string[] {
  const p = the(place);
  return [
    `Which insects could reach ${p}?`,
    "Why is the Asian tiger mosquito on Spain's list in 2000?",
    claude ? `Add the top three for ${p} to my shortlist and give me a CSV.` : `Which plants could reach ${p}?`,
    claude ? "Which ten places have the most first records? Count them in Cypher." : "Was the list for Japan in 2000 right?",
  ];
}

/** A species inside a question: "the honey bee", "the Asian tiger mosquito" (a first word that names a people or a place
 *  keeps its capital), or the scientific name when there is no everyday one. */
export const speciesInSentence = (s: Named) => {
  if (!s.common) return s.name;
  const keep = /^[A-Z][a-z]+(an|ese|ish|ic|i)\b/.test(s.common);
  return `the ${keep ? s.common : s.common.charAt(0).toLowerCase() + s.common.slice(1)}`;
};

/** Up to three questions to ask after this answer, from the components its steps support (agent/a2ui.ts). */
export function followUps(items: TraceItem[], question: string, claude: boolean, placeName: (id: number) => string | undefined, asked: Set<string>): string[] {
  const out: string[] = [];
  const add = (q: string | null) => q && !asked.has(q) && q !== question && !out.includes(q) && out.push(q);
  const why = /\bwhy\b/i.test(question);
  const steps = items.flatMap((i) => (i.type === "step" ? [i.step] : []));
  const message = surfaceFor(steps);
  const drawn = message ? validate(message, dataModelOf(steps)) : null;
  for (const v of drawn?.ok ? drawn.components : []) {
    if (v.kind === "WatchList") {
      const p = placeName(v.list.place_id);
      if (!p) continue;
      const year = v.list.as_of;
      // the species to ask about next: number 1, or number 2 when this answer was already about number 1
      const pick = v.list.species.find((s) => !(why && s.id === v.highlight)) ?? v.list.species[0];
      const sp = { name: pick.name, common: pick.common };
      add(`Why is ${speciesInSentence(sp)} on ${the(p)}'s list${year === 2023 ? "" : ` in ${year}`}?`);
      add(!v.outcomes ? `Was ${the(p)}'s list in ${year === 2023 ? 2000 : year} right?` : `What should ${the(p)} watch for next?`);
      add(`Where will ${speciesInSentence(sp)} turn up next?`);
      if (claude) add(`Add the top three for ${the(p)} to my shortlist.`);
      else if (v.list.group === "all") add(`Which insects could reach ${the(p)}?`);
    } else if (v.kind === "SpeciesMap") {
      const top = v.out.places[0];
      add(`What should ${the(top.name)} watch for next?`);
      if (v.species) add(`Why is ${speciesInSentence(v.species)} on ${the(top.name)}'s list?`);
      if (v.out.places[1]) add(`What should ${the(v.out.places[1].name)} watch for next?`);
    } else if (v.kind === "WhatIf") {
      const p = placeName(v.out.place_id);
      if (p) add(`What should ${the(p)} watch for next?`);
      if (v.species) add(`Where will ${speciesInSentence(v.species)} turn up next?`);
    } else if (v.kind === "RouteBars") {
      const p = placeName(v.out.place_id);
      if (p) add(`What should ${the(p)} watch for next?`);
    }
  }
  if (claude) add("What have I asked so far, and what did you look up?");
  return out.slice(0, 3);
}

/** The visitor's place, when a question names none and is about something: the planner gets it only when it would
 *  otherwise have nothing to look up (so a question about a species stays about the species), Claude always. */
export function placeFor(question: string, places: PlaceName[], ctx: PlaceName | null, claude: boolean): PlaceName | null {
  if (!ctx || !/[a-z]{3,}/i.test(question) || findPlace(question, places)) return null;
  if (!claude && !["unknown", "followup"].includes(parse(question, places).kind)) return null;
  return ctx;
}

/** The question as the answerer gets it, with the place added in words anyone can read in the conversation. */
export function withPlace(question: string, place: PlaceName | null, claude: boolean): string {
  if (!place) return question;
  return claude ? `${question}\n\n(My place is ${place.name}.)` : `${question} (${place.name})`;
}
