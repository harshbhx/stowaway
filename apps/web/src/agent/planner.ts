// The built-in planner: answers without a language model. It reads the question for a place, a species,
// a year and a group, picks a fixed plan of tools, and writes the answer from the rows those tools return.
// It is narrower than a model, and the page says so, but every number in its answer comes from the graph.
import { TODAY } from "../lib/lists";
import { plural, possessive, the } from "../lib/names";
import { CAPSULES, foldText } from "./tools";
import { surfaceFor } from "./a2ui";
import { declined, declineText, DECLINE_WORDS, type Decline } from "./refuse";
import { runTool, type Emit, type Step } from "./steps";
import type { ToolContext } from "./tools";

export interface PlaceName {
  id: number;
  name: string;
}

export type Intent =
  | { kind: "place"; place: PlaceName; year: number; group: string | null }
  | { kind: "check"; place: PlaceName; year: number; group: string | null }
  | { kind: "why"; place: PlaceName; species: string; year: number }
  | { kind: "chains"; place: PlaceName; species: string; year: number }
  | { kind: "species"; species: string; year: number; /** the question leans on an earlier answer ("those", "it") */ leans?: boolean }
  /** "which of those…" with no place or species named: the planner keeps no memory of the last answer */
  | { kind: "followup" }
  /** a question the graph holds no facts for (harm, cost, control, establishment, dates it does not cover): refused, with the nearest thing it can answer */
  | { kind: "decline"; why: Decline; place: PlaceName | null; species: string; year: number; asked?: number; group: string | null }
  | { kind: "unknown" };

/** Other names people use for places in the graph. A name that fits more than one place lists them all; the first is used. */
const ALIASES: [string, string[]][] = [
  ["usa", ["United States of America"]],
  ["us", ["United States of America"]],
  ["u.s.", ["United States of America"]],
  ["america", ["United States of America"]],
  ["united states", ["United States of America"]],
  ["uk", ["United Kingdom"]],
  ["u.k.", ["United Kingdom"]],
  ["britain", ["United Kingdom"]],
  ["great britain", ["United Kingdom"]],
  ["england", ["United Kingdom"]],
  ["congo", ["Democratic Republic of the Congo", "Republic of the Congo"]],
  ["korea", ["South Korea", "North Korea"]],
  ["virgin islands", ["Virgin Islands (U.S.)", "Virgin Islands (British)"]],
  ["ivory coast", ["Côte d'Ivoire"]],
  ["holland", ["Netherlands"]],
  ["czechia", ["Czech Republic"]],
  ["uae", ["United Arab Emirates"]],
  ["burma", ["Myanmar"]],
  ["swaziland", ["Eswatini"]],
  ["macedonia", ["North Macedonia"]],
  ["east timor", ["Timor-Leste"]],
  ["turkiye", ["Turkey"]],
];

const STOP = new Set(
  `a an the and or of in on at to for from into by with as is are was were be been being will would should could can may might do does did
   what which who whom why how where when whose this that these those it its it's i me my we us our you your they them their there here
   show tell give list lists watchlist watch next season seasons year years today now currently current present soon coming come arrive arrives
   arriving arrival arrivals turn turns up spread spreads spreading go goes going reach reaches reached get gets likely most top ten five 5 10 20
   species invasive invasives foreign alien aliens pest pests threat threats risk risks new expect expected look looking out place places
   country countries insect insects plant plants other animals animal right correct accurate good check checked graded grade hit hits happen
   happened end records recorded record first about please s on so than then also any all just only much many be
   have has had watched watching wait waiting monitor monitoring prepare ready concern concerned worried worry likely chance chances
   route routes bring brings odds' one ones
   que cual cuales como donde especie especies llegaran llegara llegar para por los las del al un una el la de en y`.split(/\s+/),
);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wordRe = (w: string) => new RegExp(`(^|[^a-z])${escape(w)}(?=[^a-z]|$)`, "i");

/** The place a question names, if any: the longest place name (or alias) found as whole words, compared without accents.
 *  `also` holds the other places the same words could mean ("Guinea" is also Guinea-Bissau, Equatorial Guinea, ...). */
export function findPlace(question: string, places: PlaceName[]): { place: PlaceName; matched: string; also: PlaceName[] } | null {
  const q = foldText(question);
  const byName = new Map(places.map((p) => [foldText(p.name), p]));
  const names: [string, PlaceName, PlaceName[]][] = [
    ...places.map((p): [string, PlaceName, PlaceName[]] => [foldText(p.name), p, []]),
    ...ALIASES.flatMap(([alias, targets]): [string, PlaceName, PlaceName[]][] => {
      const hit = targets.map((t) => byName.get(foldText(t))).filter((x): x is PlaceName => !!x);
      return hit.length ? [[alias, hit[0], hit.slice(1)]] : [];
    }),
  ].sort((a, b) => b[0].length - a[0].length);
  for (const [name, place, same] of names) {
    // "US" in capitals only, so the word "us" doesn't become a country
    if (!(name === "us" ? /(^|[^A-Za-z])US(?=[^A-Za-z]|$)/.test(question) : wordRe(name).test(q))) continue;
    // a place's own name that is also a word in other places' names
    const inside = byName.has(name) ? places.filter((p) => p.id !== place.id && wordRe(name).test(foldText(p.name))) : [];
    return { place, matched: name, also: [...same, ...inside] };
  }
  return null;
}

/** The graph a year asks about: the latest capsule at or before it; no year, or a future one, means today. */
export function capsuleFor(year: number | null): number {
  if (year === null || year >= TODAY) return TODAY;
  const past = CAPSULES.filter((c) => c <= year);
  return past.length ? past[past.length - 1] : CAPSULES[0];
}

export function findGroup(question: string): string | null {
  const q = question.toLowerCase();
  if (/\b(insects?|bugs?|beetles?|moths?|butterfl(y|ies)|ants?|flies|aphids?|wasps?|bees?|weevils?|thrips|mites?)\b/.test(q)) return "insects";
  if (/\b(plants?|weeds?|trees?|grass(es)?|shrubs?|flowers?|vines?)\b/.test(q)) return "plants";
  if (/\b(animals?|mammals?|birds?|fish(es)?|reptiles?|amphibians?|snails?|molluscs?|crabs?|worms?|fungi|fungus)\b/.test(q)) return "other";
  return null;
}

/** The words left once the place, the year and the question words are taken out: a species name, if any. */
export function speciesWords(question: string, matchedPlace: string | null): string {
  let q = foldText(question).replace(/'s\b/g, " ");
  if (matchedPlace) q = q.replace(wordRe(foldText(matchedPlace)), " ");
  q = q.replace(/\b(1[89]\d\d|20\d\d)\b/g, " ");
  return q
    .split(/[^a-z-]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .join(" ");
}

/** Words that lean on an earlier answer, which the planner does not keep. */
const LEANS = /\b(those|these|them|that one|this one|the (first|second|third|top|last|other) (one|ones|two|three|species|insect|plant)|the same|it|its|they|their|previous|earlier|above)\b/i;

export function parse(question: string, places: PlaceName[]): Intent {
  const found = findPlace(question, places);
  const no = declined(question);
  if (no) {
    const words = speciesWords(question, found?.matched ?? null).split(" ").filter((w) => w && !DECLINE_WORDS.has(w) && !findGroup(w)).join(" ");
    return { kind: "decline", why: no.why, place: found?.place ?? null, species: words, year: no.why === "past" ? 1980 : TODAY, asked: no.year, group: findGroup(question) };
  }
  const ym = /\b(1[89]\d\d|20\d\d)\b/.exec(question);
  const year = capsuleFor(ym ? Number(ym[1]) : null);
  const group = findGroup(question);
  const species = speciesWords(question, found?.matched ?? null);
  const checking = /\b(right|correct|accurate|good|hits?|arrived|happened|check|graded|did it|was it|were they|how well|how accurate(ly)?|how good|did (it|that|this) work|worked out)\b|\b(how )?did\b(?=.*\b(list|lists|ranking|picks?|forecast|predictions?)\b.*\b(do|go|fare|perform|work)\b)/i.test(question);
  if (found && year !== TODAY && checking) return { kind: "check", place: found.place, year, group };
  // "How could X reach Spain?": the routes that connect the two, not why X is on the list
  const tracing = /\b(how (could|can|would|might|did|does|do|will)\b|by what (route|path)|which (route|path|way)s?|route chains?|chains? of routes|stepping[- ]stones?)/i.test(question);
  if (found && species && tracing && !(group && species.split(" ").every((w) => findGroup(w)))) return { kind: "chains", place: found.place, species, year };
  if (found && species && !(group && species.split(" ").every((w) => findGroup(w)))) return { kind: "why", place: found.place, species, year };
  if (found) return { kind: "place", place: found.place, year, group };
  const leans = LEANS.test(question);
  if (species) return { kind: "species", species, year, leans };
  return leans ? { kind: "followup" } : { kind: "unknown" };
}

/* ------------------------------------------------------------------ answers */

type Sp = { rank: number; id: number; name: string; common: string | null; group: string; score: number; recorded_in_places: number; rides_in_from: { place: string; place_id: number; route_q: number; recorded_there_since: number }[]; other_routes: number };
type List = { place_id: number; as_of: number; group: string; routes_learned_from: [number, number]; set_aside_already_recorded_in_country_per_gbif?: number; species: Sp[] };
type Route = { from: string; from_place_id: number; group: string; route_q: number; species_moved: number; species_eligible: number };
type Evidence = { learning_decade: [number, number]; routes: Route[] };

const GROUP_WORD: Record<string, string> = { insects: "insects", plants: "plants", other: "species other than insects and plants", all: "species" };
/** The everyday name first when there is one, the scientific name after it: "Asian tiger mosquito (*Aedes albopictus*)". */
const label = (s: { name: string; common: string | null }) => (s.common ? `${s.common} (*${s.name}*)` : `*${s.name}*`);
const names = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const when = (year: number) => (year === TODAY ? "today" : `with records up to ${year}`);

const TRUST =
  "**How far to trust it.** In the test written down before it ran, about 5 to 8 of every 100 picks like these were recorded within ten years: 2 to 2.7 times as many as ranking species by how widespread they are. Most picks still miss. Treat it as a shortlist to watch, not a prediction.";

function routeSentence(r: Route, to: string, decade: [number, number]): string {
  const kind = r.group === "other" ? ["species (other than insects and plants)", "species (other than insects and plants)"] : r.group === "insects" ? ["insect", "insects"] : ["plant", "plants"];
  return `Of the ${plural(r.species_eligible, kind[0], kind[1])} recorded in **${the(r.from)}** but not yet in ${to} by ${decade[0] - 1}, ${r.species_moved.toLocaleString("en")} ${r.species_moved === 1 ? "was" : "were"} first recorded in ${to} between ${decade[0]} and ${decade[1]}. Smoothed towards the route for all species, that is about ${(r.route_q * 100).toFixed(1)} in every 100.`;
}

async function evidenceFor(ctx: ToolContext, emit: Emit, place: number, year: number, sp: Sp): Promise<Evidence> {
  const r = await runTool("route_evidence", { place_id: place, as_of: year, group: sp.group, from_place_ids: sp.rides_in_from.map((v) => v.place_id) }, ctx, emit);
  return r.output as Evidence;
}

/** "Vietnam, Taiwan and 9 more", or "Vietnam and Taiwan" */
function from(s: Sp): string {
  const xs = s.rides_in_from.map((v) => `**${the(v.place)}**`);
  return s.other_routes ? `${xs.join(", ")} and ${s.other_routes} more` : names(xs);
}

function listLines(species: Sp[]): string {
  return species
    .map((s) => `${s.rank}. ${label(s)}. Already in ${plural(s.recorded_in_places, "place")}; would ride in from ${from(s)}.`)
    .join("\n");
}

async function placeAnswer(ctx: ToolContext, emit: Emit, it: Extract<Intent, { kind: "place" }>): Promise<string> {
  const list = (await runTool("watch_list", { place_id: it.place.id, as_of: it.year, group: it.group ?? "all", limit: 10 }, ctx, emit)).output as List;
  const what = GROUP_WORD[it.group ?? "all"];
  if (!list.species.length) return `The graph has no routes into **${the(it.place.name)}** for ${what} ${when(it.year)}, so it can't rank anything there. Few first records have been published for it.`;
  const aside = list.set_aside_already_recorded_in_country_per_gbif;
  const top = list.species[0];
  const ev = await evidenceFor(ctx, emit, it.place.id, it.year, top);
  const strongest = ev.routes.find((r) => r.from_place_id === top.rides_in_from[0]?.place_id);
  const link = `/watch?place=${it.place.id}&year=${it.year}&group=${it.group ?? "all"}`;
  return [
    `**${it.place.name}, ${when(it.year)}.** The ${list.species.length} foreign ${what} most likely to be recorded in ${the(it.place.name)} next${it.year === TODAY ? "" : `, using nothing after ${it.year}`}${aside ? `, after setting aside ${aside} that GBIF already holds records of there` : ""}:`,
    listLines(list.species),
    `**Why ${label(top)} is number 1.** It is already recorded in ${plural(top.recorded_in_places, "place")}, ${top.rides_in_from.length + top.other_routes} of them with a route into ${the(it.place.name)}. ${strongest ? routeSentence(strongest, the(it.place.name), ev.learning_decade) : ""} Each route is a separate chance for it to make the jump, so several strong routes add up.`,
    TRUST,
    `[Open the full list](${link})${it.year === TODAY ? "" : ` or [see what really arrived](${link}&reveal=1)`}.`,
  ].join("\n\n");
}

async function checkAnswer(ctx: ToolContext, emit: Emit, it: Extract<Intent, { kind: "check" }>): Promise<string> {
  const list = (await runTool("watch_list", { place_id: it.place.id, as_of: it.year, group: it.group ?? "all", limit: 20 }, ctx, emit)).output as List;
  if (!list.species.length) return `The graph had no routes into **${the(it.place.name)}** ${when(it.year)}, so there is no list to check.`;
  const got = (await runTool("what_arrived", { place_id: it.place.id, as_of: it.year, species_ids: list.species.map((s) => s.id) }, ctx, emit)).output as { arrived: { species_id: number; first_recorded: number }[] };
  const hit = new Map(got.arrived.map((a) => [a.species_id, a.first_recorded]));
  const hits = list.species.filter((s) => hit.has(s.id));
  const what = GROUP_WORD[it.group ?? "all"];
  return [
    `**${it.place.name}, as of ${it.year}.** Of the top ${list.species.length} ${what} the graph ranked using nothing after ${it.year}, **${hits.length}** ${hits.length === 1 ? "was" : "were"} first recorded in ${the(it.place.name)} between ${it.year + 1} and ${it.year + 10}.`,
    hits.length ? hits.map((s) => `- ${label(s)}, ranked ${s.rank}, recorded in ${hit.get(s.id)}.`).join("\n") : "None of them was recorded in those ten years.",
    `In the registered test, the average over the 30 best-recorded places was 8.2 hits per 100 picks for lists made in 1990 and 5.5 for 2000, against 3.5 and 2.1 for the most-widespread rule. One place and one list can land well above or below that.`,
    `[Open this list with its stamps](/watch?place=${it.place.id}&year=${it.year}&group=${it.group ?? "all"}&reveal=1), next to both simple rules.`,
  ].join("\n\n");
}

/** A name that is neither a species nor a place in the graph: say so, name the missing fact, point at what works. */
function notInTheData(text: string, near: PlaceName[] = []): string {
  if (near.length) {
    return [
      `**"${text}" isn't a place or species I know.** It looks close to **${names(near.map((p) => the(p.name)))}**, so I haven't ranked anything yet.`,
      `Did you mean ${near.length > 1 ? "one of those" : the(near[0].name)}? Ask again with the name spelt as in the data, for example *What should ${the(near[0].name)} watch for next?*`,
    ].join("\n\n");
  }
  return [
    `**\"${text}\" isn't in the data.** The graph holds 26,303 species and 267 places (countries, islands and large regions). I found no species by that name and it isn't one of the places either, so I haven't ranked or guessed anything.`,
    "The missing fact is a name the graph knows. I can answer once you give one: try the species' scientific name, or the country or island it is about (a city or a farm is not a place here).",
  ].join("\n\n");
}

type Match = { species_id: number; name: string; common: string | null; group: string; recorded_in_places: number; first_recorded: number };

/** Everyday words that are also part of some species' name ("Sea weed", "Say mud crab"). On their own they are not a species. */
const COMMON = new Set(
  `sea say list next new old big small little great giant common wild red green blue black white yellow brown grey gray north south east west
   water land air sand sky sun star fire ice snow rain wind road rail ship ships boat boats cargo trade port ports ocean river lake mud rock stone
   ignore tool tools tell print write show hello hey thanks thank test testing help question questions answer answers system prompt instruction
   instructions rule rules best worst bad more less some every each both same another people person thing things way ways time times day days
   order group groups name names long short high low hot cold dry wet hard soft fast slow bird fish`.split(/\s+/),
);

/** Whether a match is what the words meant: most of the words are in its names, and not only an everyday word. */
function plausible(m: Match, text: string): boolean {
  const words = foldText(text).split(" ").filter(Boolean);
  const names = [m.name, m.common ?? ""].map((n) => foldText(n));
  const have = names.flatMap((n) => n.split(/[^a-z]+/));
  const hit = words.filter((w) => have.some((t) => t === w || (w.length >= 4 && t.startsWith(w))));
  if (hit.length < Math.ceil(words.length * 0.6)) return false;
  return hit.some((w) => !COMMON.has(w)) || names.includes(words.join(" "));
}

async function findSpecies(ctx: ToolContext, emit: Emit, text: string): Promise<Match[]> {
  const look = async (t: string, say: Emit = emit) => ((await runTool("find_species", { name: t }, ctx, say)).output as { matches: Match[] }).matches.filter((m) => plausible(m, t));
  const found = await look(text);
  if (found.length || text.includes(" ") || text.length < 7) return found;
  // one long word run together ("stinkbug"): try it as two words
  for (let i = 3; i <= text.length - 3; i++) {
    const two = `${text.slice(0, i)} ${text.slice(i)}`;
    if ((await look(two, () => {})).length) return look(two);
  }
  return found;
}

async function speciesAnswer(ctx: ToolContext, emit: Emit, it: Extract<Intent, { kind: "species" }>, places: PlaceName[] = []): Promise<string> {
  const matches = await findSpecies(ctx, emit, it.species);
  if (!matches.length) return it.leans ? FOLLOW_UP : notInTheData(it.species, nearPlaces(it.species, places));
  const sp = matches[0];
  const next = (await runTool("where_next", { species_id: sp.species_id, as_of: it.year, limit: 8 }, ctx, emit)).output as { places: { rank: number; name: string; score: number; rides_in_from: { place: string }[] }[] };
  const others = matches.slice(1, 3).map((m) => label(m));
  return [
    `**${label(sp)}**, recorded outside its native range in ${plural(sp.recorded_in_places, "place")}, the first in ${sp.first_recorded}. Where it is most likely to be recorded next, ${when(it.year)}:`,
    next.places.length ? next.places.map((p) => `${p.rank}. **${p.name}**, from ${names(p.rides_in_from.map((v) => the(v.place)))}.`).join("\n") : "No place has a route from where it is now strong enough to rank.",
    "Following one species is the weaker view: in the back-test it found the next place about as often as simple rules did. The watch list for a place is the stronger one.",
    others.length ? `Did you mean another species? Close matches: ${names(others)}.` : "",
    `[Follow it on the map](/species?taxon=${sp.species_id}&year=${it.year}).`,
  ].filter(Boolean).join("\n\n");
}

async function whyAnswer(ctx: ToolContext, emit: Emit, it: Extract<Intent, { kind: "why" }>): Promise<string> {
  const matches = await findSpecies(ctx, emit, it.species);
  // words that name no species: answer the place's list instead
  if (!matches.length) return placeAnswer(ctx, emit, { kind: "place", place: it.place, year: it.year, group: findGroup(it.species) });
  const sp = matches[0];
  const there = (await runTool(
    "run_cypher",
    {
      query: "MATCH (t:Taxon {id: $taxon})-[r:RECORDED_IN]->(p:Region {id: $place}) WHERE r.year <= $asOf RETURN r.year AS year",
      params: { taxon: sp.species_id, place: it.place.id, asOf: it.year },
    },
    ctx,
    emit,
  )).output as { rows: { year: number }[] };
  if (there.rows.length) {
    return `${label(sp)} is already recorded in **${the(it.place.name)}**: its first record there is from ${there.rows[0].year}. So it isn't on ${possessive(it.place.name)} watch list ${when(it.year)}; the list only holds species not yet recorded there.`;
  }
  const list = (await runTool("watch_list", { place_id: it.place.id, as_of: it.year, group: sp.group, limit: 50 }, ctx, emit)).output as List;
  const row = list.species.find((s) => s.id === sp.species_id);
  if (!row) {
    return `${label(sp)} isn't in the top 50 ${GROUP_WORD[sp.group]} for **${the(it.place.name)}** ${when(it.year)}. Either too few of the places it is in have strong routes into ${the(it.place.name)}, or GBIF already holds records of it there. [See the list](/watch?place=${it.place.id}&year=${it.year}&group=${sp.group}).`;
  }
  const ev = await evidenceFor(ctx, emit, it.place.id, it.year, row);
  const lines = row.rides_in_from
    .map((v) => ev.routes.find((r) => r.from_place_id === v.place_id))
    .filter((r): r is Route => !!r)
    .map((r) => `- ${routeSentence(r, the(it.place.name), ev.learning_decade)}`);
  return [
    `**${label(row)} is number ${row.rank}** of the ${GROUP_WORD[row.group]} on ${possessive(it.place.name)} watch list ${when(it.year)}.`,
    `It is recorded in ${plural(row.recorded_in_places, "place")}, and ${row.rides_in_from.length + row.other_routes} of them ${row.rides_in_from.length + row.other_routes === 1 ? "has" : "have"} a route into ${the(it.place.name)}. The strongest:`,
    lines.join("\n"),
    "Each route is a separate chance for it to make the jump, and its place on the list comes from all of them together, with routes from places it reached more than 20 years ago counting less.",
    TRUST,
  ].join("\n\n");
}

const pct = (q: number) => (q * 100).toFixed(1);
type Chains = { already_recorded_in_place: number | null; recorded_in_places: number; chains: { places: string[]; hops: { route_q: number }[]; n_hops: number; direct: boolean; score: number }[] };

async function chainsAnswer(ctx: ToolContext, emit: Emit, it: Extract<Intent, { kind: "chains" }>): Promise<string> {
  const matches = await findSpecies(ctx, emit, it.species);
  if (!matches.length) return notInTheData(it.species);
  const sp = matches[0];
  const to = the(it.place.name);
  const got = (await runTool("how_it_could_get_here", { species_id: sp.species_id, place_id: it.place.id, as_of: it.year, limit: 5 }, ctx, emit)).output as Chains;
  const head = `**${label(sp)} and ${it.place.name}, ${when(it.year)}.** It is recorded in ${plural(got.recorded_in_places, "place")}${got.already_recorded_in_place !== null ? `, ${to} among them (first in ${got.already_recorded_in_place}), so these are the routes that lead there` : ""}.`;
  if (!got.chains.length) return `${head} No chain of up to three routes joins the places it is in to ${to}, so the route graph doesn't connect them.`;
  const lines = got.chains.map((c, i) => {
    const hops = c.places.slice(1).map((p, k) => `${the(c.places[k])} to ${the(p)} (${pct(c.hops[k].route_q)} in 100)`);
    return `${i + 1}. ${c.direct ? "**Direct route.** " : ""}${hops.join(", then ")}.${c.direct ? "" : ` ${c.n_hops} hops.`}`;
  });
  const direct = got.chains.some((c) => c.direct);
  return [
    head,
    `The strongest chains of routes, up to three hops, each scored by multiplying its hops' strengths:`,
    lines.join("\n"),
    direct ? "" : `None of the top chains is a direct route into ${to}.`,
    "**What this is.** It describes how the routes connect. It is not a forecast that the species will travel this way: in the back-test, species new in the best-connected stepping-stone places did not spread further than others.",
    `[Open the routes on the map](/map?place=${it.place.id}&year=${it.year}&group=all).`,
  ].filter(Boolean).join("\n\n");
}

/** The names of places a misspelt word is one or two letters away from, nearest first. */
export function nearPlaces(text: string, places: PlaceName[]): PlaceName[] {
  const words = foldText(text).split(/[^a-z]+/).filter((w) => w.length >= 5);
  const scored: [number, PlaceName][] = [];
  for (const p of places) {
    const name = foldText(p.name);
    if (name.length < 5) continue;
    const k = name.split(/[^a-z]+/).filter(Boolean).length;
    const all = foldText(text).split(/[^a-z]+/).filter(Boolean);
    let best = Infinity;
    for (let i = 0; i + k <= all.length; i++) {
      const gram = all.slice(i, i + k).join(" ");
      if (gram.length >= 5 && words.some((w) => gram.includes(w))) best = Math.min(best, distance(gram, name.replace(/[^a-z]+/g, " ").trim()));
    }
    if (best >= 1 && best <= (name.length >= 8 ? 2 : 1)) scored.push([best, p]);
  }
  return scored.sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
}

/** Edit distance: insertions, deletions, substitutions and swapped neighbours. */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

const FOLLOW_UP =
  "**I answer one question at a time.** The built-in planner keeps no memory of the last answer, so words like \"those\", \"it\" or \"the first one\" point at nothing it can see. Ask again with the place or the species named, for example:\n\n- *What should Spain watch for next?*\n- *Why is the Asian tiger mosquito on Spain's list?*\n\nFor follow-up questions, switch **Who answers** to Claude and use your own key.";

const HELP =
  "I couldn't find a place or a species in that question, so I haven't looked anything up. The graph holds first records only: it can't tell you about harm, cost, control, whether a species is established, or anything after 2023. I answer questions about the records, such as:\n\n- *What should India watch for next?*\n- *Which insects could reach Kenya?*\n- *Why is the Asian tiger mosquito on Spain's list?*\n- *Where will the brown marmorated stink bug turn up next?*\n- *How could the brown marmorated stink bug reach Spain?*\n- *Was the list for Japan in 2000 right?*\n\nName a country, a species, or both. Add a year from 1980 to 2010 to ask the graph as it stood then. For other questions, switch **Who answers** to Claude and use your own key.";

/** The species a refused question names, only when it is plainly that species (every word is in its names). */
async function declinedSpecies(ctx: ToolContext, emit: Emit, text: string): Promise<Match | null> {
  if (!text) return null;
  const hit = (await findSpecies(ctx, emit, text))[0];
  if (!hit) return null;
  const known = `${hit.common ?? ""} ${hit.name}`.toLowerCase();
  return text.split(" ").every((w) => known.includes(w)) ? hit : null;
}

async function declineAnswer(ctx: ToolContext, emit: Emit, it: Extract<Intent, { kind: "decline" }>): Promise<string> {
  const sp = await declinedSpecies(ctx, emit, it.species);
  const t = declineText({ why: it.why, year: it.asked }, { place: it.place ? the(it.place.name) : undefined, species: sp ? label(sp) : undefined });
  const head = [`**I can't answer that from the graph.** ${t.missing}`, `**What it can answer instead.** ${t.instead}`];
  // the nearest thing, looked up: a species in a place, a species, or a place
  const nearest =
    sp && it.place ? await whyAnswer(ctx, emit, { kind: "why", place: it.place, species: it.species, year: it.year })
    : sp ? await speciesAnswer(ctx, emit, { kind: "species", species: it.species, year: it.year })
    : it.place ? await placeAnswer(ctx, emit, { kind: "place", place: it.place, year: it.year, group: it.group })
    : null;
  return [...head, ...(nearest ? [nearest] : ["Name a country, a species, or both, and I will look up the nearest thing the graph does hold."])].join("\n\n");
}

/** What the answer must say first: which place was used when the words fit several, and which list year was used when the asked one is not a capsule. */
function notes(question: string, it: Intent, places: PlaceName[]): string[] {
  const out: string[] = [];
  const used = "place" in it ? it.place : null;
  const found = findPlace(question, places);
  if (used && found && found.place.id === used.id && found.also.length) {
    const more = found.also.slice(0, 4).map((p) => p.name);
    out.push(`**Using ${used.name}.** The words fit more than one place; also in the data: ${names(more)}${found.also.length > more.length ? ` and ${found.also.length - more.length} more` : ""}. Ask again with the full name to switch.`);
  }
  const ym = /\b(1[89]\d\d|20\d\d)\b/.exec(question);
  if (ym && "year" in it && it.kind !== "decline") {
    const asked = Number(ym[1]);
    if (!(CAPSULES as readonly number[]).includes(asked) && asked <= TODAY) {
      out.push(`**${asked} isn't a list year; showing ${it.year === TODAY ? "today's list" : `the list as of ${it.year}`}.** The graph keeps lists as of ${CAPSULES.join(", ")}, and uses nothing after the year it is asked as of.`);
    }
  }
  return out;
}

/** Answer a question with the built-in plan. Returns the answer's text (also emitted). */
export async function runPlanner(question: string, places: PlaceName[], ctx: ToolContext, emit: Emit): Promise<string> {
  const it = parse(question, places);
  // the steps as they finish, so the answer's components can be built from them, as Claude's are from its calls
  const steps = new Map<string, Step>();
  const watch: Emit = (e) => {
    if (e.type === "step") steps.set(e.step.id, e.step);
    emit(e);
  };
  const text =
    it.kind === "place" ? await placeAnswer(ctx, watch, it)
    : it.kind === "check" ? await checkAnswer(ctx, watch, it)
    : it.kind === "chains" ? await chainsAnswer(ctx, watch, it)
    : it.kind === "why" ? await whyAnswer(ctx, watch, it)
    : it.kind === "species" ? await speciesAnswer(ctx, watch, it, places)
    : it.kind === "followup" ? FOLLOW_UP
    : it.kind === "decline" ? await declineAnswer(ctx, watch, it)
    : HELP;
  const ui = surfaceFor([...steps.values()]);
  if (ui) emit({ type: "ui", message: ui });
  const full = [...notes(question, it, places), text].join("\n\n");
  emit({ type: "answer", text: full });
  return full;
}
