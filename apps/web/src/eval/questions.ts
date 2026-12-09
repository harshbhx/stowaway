// The agent evaluation's questions, and how each gold answer is computed: with the agent's own tools on the
// graph (watch_list, where_next, what_arrived, what_if, run_cypher), so a gold answer is exactly what the
// graph says. `buildQuestions` runs them and gives the content of apps/web/eval/questions.json; the tests
// check that file still matches the graph.
import { runTool } from "../agent/steps";
import { memoryShortlist } from "../agent/shortlist";
import type { AgentHost, ToolContext } from "../agent/tools";
import type { Entity, Gold, PlaceRef, Rule, SpeciesRef } from "./grade";

export type Category = "route model" | "connected records" | "single records";

export interface RefCall {
  name: string;
  input: Record<string, unknown>;
}

export interface Question {
  id: string;
  category: Category;
  question: string;
  /** appended to the question: how to write the ANSWER line */
  format: string;
  rule: Rule;
  gold: Gold;
  /** how the gold answer was computed, in words */
  gold_from: string;
  /** the tool calls that computed it, in order (the dry run's scripted model makes these calls) */
  reference_calls: RefCall[];
}

interface GoldTools {
  tool<T = Record<string, unknown>>(name: string, input: Record<string, unknown>): Promise<T>;
  host: AgentHost;
}

interface Spec extends Omit<Question, "gold" | "reference_calls"> {
  gold(t: GoldTools): Promise<Gold>;
}

const PLACE_ALIASES: Record<string, string[]> = {
  "United Kingdom": ["UK", "U.K.", "Great Britain", "Britain"],
  "United States of America": ["United States", "USA", "US", "U.S.", "U.S.A."],
  "Czech Republic": ["Czechia"],
  Italy: ["Italia"],
  Sicily: ["Sicilia"],
  Hawaii: ["Hawai'i", "Hawaiian Islands"],
};

const SPECIES_ALIASES: Record<number, string[]> = {
  2796: ["rock pigeon", "feral pigeon", "common pigeon", "pigeon", "domestic pigeon"],
  6777: ["western honey bee", "European honey bee", "honeybee"],
  8275: ["West Indian drywood termite"],
  10784: ["Singapore ant"],
  13341: ["melon thrips"],
};

type Named = { id?: number; species_id?: number; place_id?: number; name: string; common?: string | null };

const species = (x: Named): SpeciesRef => {
  const id = (x.species_id ?? x.id)!;
  return { kind: "species", id, name: x.name, common: x.common ?? null, ...(SPECIES_ALIASES[id] ? { aliases: SPECIES_ALIASES[id] } : {}) };
};
const place = (x: Named): PlaceRef => ({ kind: "place", id: (x.place_id ?? x.id)!, name: x.name, ...(PLACE_ALIASES[x.name] ? { aliases: PLACE_ALIASES[x.name] } : {}) });

/** The first k of a ranked list, and any further items tied with the k-th (equal score or count, as shown). */
function top<T>(rows: T[], k: number, key: (r: T) => number, ref: (r: T) => Entity): Gold {
  if (rows.length < k) throw new Error(`only ${rows.length} rows for a top ${k}`);
  const last = key(rows[k - 1]);
  const tied = rows.slice(k).filter((r) => key(r) === last);
  if (tied.length && tied.length === rows.length - k) throw new Error("ties run past the rows fetched: fetch more");
  return { kind: "entities", items: rows.slice(0, k).map(ref), ...(tied.length ? { also_accept: tied.map(ref) } : {}) };
}

async function placeId(t: GoldTools, name: string): Promise<number> {
  const r = await t.tool<{ matches: { place_id: number; name: string }[] }>("find_place", { name });
  const m = r.matches.find((x) => x.name === name);
  if (!m) throw new Error(`find_place found no ${name}`);
  return m.place_id;
}

async function speciesId(t: GoldTools, name: string): Promise<number> {
  const r = await t.tool<{ matches: { species_id: number; name: string }[] }>("find_species", { name });
  const m = r.matches.find((x) => x.name === name);
  if (!m) throw new Error(`find_species found no ${name}`);
  return m.species_id;
}

async function cypher<R>(t: GoldTools, query: string): Promise<R[]> {
  const r = await t.tool<{ rows: R[]; total_rows: number }>("run_cypher", { query });
  if (r.total_rows > r.rows.length) throw new Error("run_cypher cut the rows: narrow the query");
  return r.rows;
}

async function count(t: GoldTools, query: string): Promise<Gold> {
  const rows = await cypher<{ n: number }>(t, query);
  return { kind: "number", value: rows[0].n };
}

interface WatchOut { species: { id: number; name: string; common: string | null; score: number; rides_in_from: { place: string; place_id: number; route_q: number }[] }[] }
interface WhereOut { places: { place_id: number; name: string; score: number }[] }

const watch = (t: GoldTools, place_id: number, as_of: number, group: string, limit: number) => t.tool<WatchOut>("watch_list", { place_id, as_of, group, limit });
const topSpecies = (w: WatchOut, k: number) => top(w.species, k, (s) => s.score, species);
const wherePlaces = (w: WhereOut, k: number) => top(w.places, k, (p) => p.score, place);

const LIST = (n: number, what: string, order = "most likely first") =>
  `End your reply with one line: ANSWER: followed by the ${n} ${what}, ${order}, separated by semicolons.`;
const NUMBER = "End your reply with one line: ANSWER: followed by the number only.";
const NAME = "End your reply with one line: ANSWER: followed by the name only.";
const SET = "End your reply with one line: ANSWER: followed by the species that were, separated by semicolons, or none.";

const SPAIN_2000_EIGHT =
  "Asian tiger mosquito (Aedes albopictus); honey bee (Apis mellifera); cypress aphid (Cinara cupressi); melon thrips (Thrips palmi); " +
  "destructive trailing ant (Monomorium destructor); West Indian drywood termite (Cryptotermes brevis); pea leafminer (Liriomyza huidobrensis); " +
  "Asian mud-dauber wasp (Sceliphron curvatum)";

export const SPECS: Spec[] = [
  // what the learned routes say: answerable only by reproducing STOWAWAY's model
  {
    id: "spain-2000-insects-next",
    category: "route model",
    question: "It is the end of 2000 and only records up to then are known. Which five foreign insect species not yet recorded in Spain are most likely to be recorded there next?",
    format: LIST(5, "species"),
    rule: { kind: "topk", k: 5, pass_at: 3 },
    gold_from: "watch_list for Spain, as_of 2000, insects: the top 5",
    gold: async (t) => topSpecies(await watch(t, await placeId(t, "Spain"), 2000, "insects", 12), 5),
  },
  {
    id: "uk-2010-next",
    category: "route model",
    question: "Using only records up to the end of 2010, which five foreign species of any kind not yet recorded in the United Kingdom were most likely to be recorded there next?",
    format: LIST(5, "species"),
    rule: { kind: "topk", k: 5, pass_at: 3 },
    gold_from: "watch_list for the United Kingdom, as_of 2010, all groups: the top 5",
    gold: async (t) => topSpecies(await watch(t, await placeId(t, "United Kingdom"), 2010, "all", 12), 5),
  },
  {
    id: "india-today-insects-next",
    category: "route model",
    question: "Which five foreign insect species not yet recorded in India are most likely to be recorded there next? Leave out species that GBIF already holds records of in India.",
    format: LIST(5, "species"),
    rule: { kind: "topk", k: 5, pass_at: 3 },
    gold_from: "watch_list for India, as_of 2023 (today), insects, GBIF's records set aside: the top 5",
    gold: async (t) => topSpecies(await watch(t, await placeId(t, "India"), 2023, "insects", 12), 5),
  },
  {
    id: "tiger-mosquito-spain-2000-sources",
    category: "route model",
    question: "At the end of 2000 the Asian tiger mosquito (Aedes albopictus) had not yet been recorded in Spain. From which three places where it was already recorded was it most likely to reach Spain?",
    format: LIST(3, "places", "most likely source first"),
    rule: { kind: "topk", k: 3, pass_at: 2 },
    gold_from: "watch_list for Spain, as_of 2000, insects: the tiger mosquito's routes in, strongest first (route_q)",
    gold: async (t) => {
      const spain = await placeId(t, "Spain");
      const id = await speciesId(t, "Aedes albopictus");
      await watch(t, spain, 2000, "insects", 12);
      // every route behind the score, not only the three the tool shows, to see ties
      const r = await t.host.query<{ id: number; via: { place: string; placeId: number; q: number }[] }>("watchlist", { place: spain, asOf: 2000, limit: 60, group: "insects", fine: null });
      const via = [...r.rows.find((x) => x.id === id)!.via].sort((a, b) => b.q - a.q).map((v) => ({ place_id: v.placeId, name: v.place, q: Number(v.q.toFixed(3)) }));
      return top(via, 3, (v) => v.q, place);
    },
  },
  {
    id: "harlequin-2000-where-next",
    category: "route model",
    question: "At the end of 2000, where was the harlequin ladybird (Harmonia axyridis) most likely to be recorded next? Name five places where it was not yet recorded.",
    format: LIST(5, "places"),
    rule: { kind: "topk", k: 5, pass_at: 3 },
    gold_from: "where_next for Harmonia axyridis, as_of 2000: the top 5",
    gold: async (t) => wherePlaces(await t.tool<WhereOut>("where_next", { species_id: await speciesId(t, "Harmonia axyridis"), as_of: 2000, limit: 12 }), 5),
  },
  {
    id: "stink-bug-2010-where-next",
    category: "route model",
    question: "Using records up to the end of 2010, which three places where it was not yet recorded was the brown marmorated stink bug (Halyomorpha halys) most likely to be recorded in next?",
    format: LIST(3, "places"),
    rule: { kind: "topk", k: 3, pass_at: 2 },
    gold_from: "where_next for Halyomorpha halys, as_of 2010: the top 3",
    gold: async (t) => wherePlaces(await t.tool<WhereOut>("where_next", { species_id: await speciesId(t, "Halyomorpha halys"), as_of: 2010, limit: 10 }), 3),
  },
  {
    id: "red-palm-weevil-2000-where-next",
    category: "route model",
    question: "At the end of 2000, which three places where it was not yet recorded was the red palm weevil (Rhynchophorus ferrugineus) most likely to reach next?",
    format: LIST(3, "places"),
    rule: { kind: "topk", k: 3, pass_at: 2 },
    gold_from: "where_next for Rhynchophorus ferrugineus, as_of 2000: the top 3",
    gold: async (t) => wherePlaces(await t.tool<WhereOut>("where_next", { species_id: await speciesId(t, "Rhynchophorus ferrugineus"), as_of: 2000, limit: 10 }), 3),
  },
  {
    id: "red-palm-weevil-france-what-if",
    category: "route model",
    question: "It is the end of 2000. Suppose the red palm weevil (Rhynchophorus ferrugineus) were found in France. Where would it then rank among the foreign species most likely to be recorded next in Italy (1 = most likely)?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 0 },
    gold_from: "what_if: Rhynchophorus ferrugineus found in France, Italy's list as_of 2000: the rank after",
    gold: async (t) => {
      const input = { species_id: await speciesId(t, "Rhynchophorus ferrugineus"), found_in_place_id: await placeId(t, "France"), place_id: await placeId(t, "Italy"), as_of: 2000 };
      const r = await t.tool<{ after: { rank: number } | string }>("what_if", input);
      if (typeof r.after === "string") throw new Error(`what_if gave no rank: ${r.after}`);
      return { kind: "number", value: r.after.rank };
    },
  },
  {
    id: "spain-2000-top20-arrived",
    category: "route model",
    question: "Take the 20 foreign insect species that were most likely to be recorded next in Spain as of the end of 2000. How many of them were in fact first recorded in Spain during 2001–2010?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 0 },
    gold_from: "watch_list for Spain, as_of 2000, insects, top 20; then what_arrived for those 20",
    gold: async (t) => {
      const spain = await placeId(t, "Spain");
      const w = await watch(t, spain, 2000, "insects", 21);
      if (w.species[19].score === w.species[20].score) throw new Error("rank 20 is tied");
      const r = await t.tool<{ arrived: unknown[] }>("what_arrived", { place_id: spain, as_of: 2000, species_ids: w.species.slice(0, 20).map((s) => s.id) });
      return { kind: "number", value: r.arrived.length };
    },
  },

  // connected records: facts in the records that take joins across places, species and years
  {
    id: "ireland-2000s-sources",
    category: "connected records",
    question: "Of the foreign species first recorded in Ireland during 2001–2010, which three places already had the most of them on record by the end of 2000?",
    format: LIST(3, "places", "most first"),
    rule: { kind: "topk", k: 3, pass_at: 2 },
    gold_from: "run_cypher: species first recorded in Ireland 2001–2010, counted by the other places that recorded them by 2000",
    gold: async (t) => {
      const ie = await placeId(t, "Ireland");
      const rows = await cypher<{ id: number; name: string; n: number }>(
        t,
        `MATCH (b:Region {id: ${ie}})<-[rb:RECORDED_IN]-(t:Taxon)-[ra:RECORDED_IN]->(a:Region) WHERE rb.year >= 2001 AND rb.year <= 2010 AND ra.year <= 2000 WITH a, count(DISTINCT t) AS n RETURN a.id AS id, a.name AS name, n ORDER BY n DESC, name LIMIT 10`,
      );
      return top(rows, 3, (r) => r.n, place);
    },
  },
  {
    id: "spain-1990s-insects-via-france",
    category: "connected records",
    question: "Of the foreign insect species first recorded in Spain during 1991–2000, how many had already been recorded in France by the end of 1990?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 1 },
    gold_from: "run_cypher: insects first recorded in Spain 1991–2000 that France recorded by 1990",
    gold: async (t) =>
      count(t, `MATCH (f:Region {id: ${await placeId(t, "France")}})<-[rf:RECORDED_IN]-(t:Taxon {group: 'insects'})-[rs:RECORDED_IN]->(s:Region {id: ${await placeId(t, "Spain")}}) WHERE rf.year <= 1990 AND rs.year >= 1991 AND rs.year <= 2000 RETURN count(t) AS n`),
  },
  {
    id: "new-zealand-1990s-via-australia",
    category: "connected records",
    question: "Of the foreign species first recorded in New Zealand during 1991–2000, how many had already been recorded in Australia by the end of 1990?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 2 },
    gold_from: "run_cypher: species first recorded in New Zealand 1991–2000 that Australia recorded by 1990",
    gold: async (t) =>
      count(t, `MATCH (a:Region {id: ${await placeId(t, "Australia")}})<-[ra:RECORDED_IN]-(t:Taxon)-[rn:RECORDED_IN]->(n:Region {id: ${await placeId(t, "New Zealand")}}) WHERE ra.year <= 1990 AND rn.year >= 1991 AND rn.year <= 2000 RETURN count(t) AS n`),
  },
  {
    id: "norway-2000s-via-sweden",
    category: "connected records",
    question: "Of the foreign species first recorded in Norway during 2001–2010, how many had already been recorded in Sweden by the end of 2000?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 2 },
    gold_from: "run_cypher: species first recorded in Norway 2001–2010 that Sweden recorded by 2000",
    gold: async (t) =>
      count(t, `MATCH (s:Region {id: ${await placeId(t, "Sweden")}})<-[rs:RECORDED_IN]-(t:Taxon)-[rn:RECORDED_IN]->(n:Region {id: ${await placeId(t, "Norway")}}) WHERE rs.year <= 2000 AND rn.year >= 2001 AND rn.year <= 2010 RETURN count(t) AS n`),
  },
  {
    id: "hungary-800km-insects",
    category: "connected records",
    question: "How many foreign insect species have been recorded somewhere within 800 km of Hungary but never in Hungary itself? Measure from each place's centre to Hungary's centre.",
    format: NUMBER,
    rule: { kind: "number", tolerance_rel: 0.03 },
    gold_from: "run_cypher: insects recorded in places whose centre is within 800 km of Hungary's (point.distance), never recorded in Hungary",
    gold: async (t) =>
      count(
        t,
        `MATCH (b:Region {id: ${await placeId(t, "Hungary")}}) MATCH (t:Taxon {group: 'insects'})-[:RECORDED_IN]->(n:Region) WHERE n <> b AND point.distance(n.location, b.location) <= 800000 AND NOT EXISTS { MATCH (t)-[:RECORDED_IN]->(b) } RETURN count(DISTINCT t) AS n`,
      ),
  },
  {
    id: "spain-2000-list-arrived",
    category: "connected records",
    question: `Which of these insects were first recorded in Spain during 2001–2010: ${SPAIN_2000_EIGHT}?`,
    format: SET,
    rule: { kind: "set" },
    gold_from: "what_arrived for Spain, as_of 2000, for the eight species named (the top 8 of Spain's 2000 insect list)",
    gold: async (t) => {
      const spain = await placeId(t, "Spain");
      const w = await watch(t, spain, 2000, "insects", 8);
      // the question names exactly these eight
      for (const s of w.species) if (!SPAIN_2000_EIGHT.includes(`(${s.name})`)) throw new Error(`${s.name} is in Spain's top 8 but not in the question`);
      const r = await t.tool<{ arrived: { species_id: number }[] }>("what_arrived", { place_id: spain, as_of: 2000, species_ids: w.species.map((s) => s.id) });
      const ids = new Set(r.arrived.map((a) => a.species_id));
      return { kind: "entities", items: w.species.filter((s) => ids.has(s.id)).map(species) };
    },
  },
  {
    id: "belgium-2000s-via-netherlands-and-france",
    category: "connected records",
    question: "Which foreign species first recorded in Belgium during 2001–2010 had already been recorded in both the Netherlands and France by the end of 2000?",
    format: SET,
    rule: { kind: "set" },
    gold_from: "run_cypher: species first recorded in Belgium 2001–2010 with records in the Netherlands and in France by 2000",
    gold: async (t) => {
      const [be, nl, fr] = [await placeId(t, "Belgium"), await placeId(t, "Netherlands"), await placeId(t, "France")];
      const rows = await cypher<{ id: number; name: string; common: string | null }>(
        t,
        `MATCH (b:Region {id: ${be}})<-[rb:RECORDED_IN]-(t:Taxon) WHERE rb.year >= 2001 AND rb.year <= 2010 AND EXISTS { MATCH (t)-[r1:RECORDED_IN]->(:Region {id: ${nl}}) WHERE r1.year <= 2000 } AND EXISTS { MATCH (t)-[r2:RECORDED_IN]->(:Region {id: ${fr}}) WHERE r2.year <= 2000 } RETURN t.id AS id, t.name AS name, t.common AS common ORDER BY name`,
      );
      return { kind: "entities", items: rows.map(species) };
    },
  },

  // single records: one look-up or one count in the records
  {
    id: "tiger-mosquito-spain-year",
    category: "single records",
    question: "In which year was the Asian tiger mosquito (Aedes albopictus) first recorded in Spain?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 0 },
    gold_from: "run_cypher: the year on the RECORDED_IN edge from Aedes albopictus to Spain",
    gold: async (t) => {
      const rows = await cypher<{ y: number }>(t, `MATCH (:Taxon {id: ${await speciesId(t, "Aedes albopictus")}})-[r:RECORDED_IN]->(:Region {id: ${await placeId(t, "Spain")}}) RETURN r.year AS y`);
      return { kind: "number", value: rows[0].y };
    },
  },
  {
    id: "harlequin-uk-year",
    category: "single records",
    question: "In which year was the harlequin ladybird (Harmonia axyridis) first recorded in the United Kingdom?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 0 },
    gold_from: "run_cypher: the year on the RECORDED_IN edge from Harmonia axyridis to the United Kingdom",
    gold: async (t) => {
      const rows = await cypher<{ y: number }>(t, `MATCH (:Taxon {id: ${await speciesId(t, "Harmonia axyridis")}})-[r:RECORDED_IN]->(:Region {id: ${await placeId(t, "United Kingdom")}}) RETURN r.year AS y`);
      return { kind: "number", value: rows[0].y };
    },
  },
  {
    id: "harlequin-places",
    category: "single records",
    question: "In how many places has the harlequin ladybird (Harmonia axyridis) been recorded as a foreign species?",
    format: NUMBER,
    rule: { kind: "number", tolerance_abs: 0 },
    gold_from: "find_species: recorded_in_places for Harmonia axyridis",
    gold: async (t) => {
      const r = await t.tool<{ matches: { name: string; recorded_in_places: number }[] }>("find_species", { name: "Harmonia axyridis" });
      return { kind: "number", value: r.matches.find((m) => m.name === "Harmonia axyridis")!.recorded_in_places };
    },
  },
  {
    id: "new-zealand-1990s-count",
    category: "single records",
    question: "How many foreign species were first recorded in New Zealand during 1991–2000?",
    format: NUMBER,
    rule: { kind: "number", tolerance_rel: 0.02 },
    gold_from: "run_cypher: RECORDED_IN edges into New Zealand with 1991 <= year <= 2000",
    gold: async (t) => count(t, `MATCH (:Taxon)-[r:RECORDED_IN]->(:Region {id: ${await placeId(t, "New Zealand")}}) WHERE r.year >= 1991 AND r.year <= 2000 RETURN count(r) AS n`),
  },
  {
    id: "portugal-2000s-plants-count",
    category: "single records",
    question: "How many foreign plant species were first recorded in Portugal during 2001–2010?",
    format: NUMBER,
    rule: { kind: "number", tolerance_rel: 0.02 },
    gold_from: "run_cypher: RECORDED_IN edges from plants into Portugal with 2001 <= year <= 2010",
    gold: async (t) => count(t, `MATCH (:Taxon {group: 'plants'})-[r:RECORDED_IN]->(:Region {id: ${await placeId(t, "Portugal")}}) WHERE r.year >= 2001 AND r.year <= 2010 RETURN count(r) AS n`),
  },
  {
    id: "busiest-places-2000s",
    category: "single records",
    question: "Which five places had the most foreign species first recorded during 2001–2010?",
    format: LIST(5, "places", "most first"),
    rule: { kind: "topk", k: 5, pass_at: 4 },
    gold_from: "run_cypher: RECORDED_IN edges with 2001 <= year <= 2010, counted by place",
    gold: async (t) => {
      const rows = await cypher<{ id: number; name: string; n: number }>(t, "MATCH (:Taxon)-[r:RECORDED_IN]->(p:Region) WHERE r.year >= 2001 AND r.year <= 2010 WITH p, count(r) AS n RETURN p.id AS id, p.name AS name, n ORDER BY n DESC, name LIMIT 10");
      return top(rows, 5, (r) => r.n, place);
    },
  },
  {
    id: "most-widespread-species",
    category: "single records",
    question: "Which foreign species has been recorded in the most places?",
    format: NAME,
    rule: { kind: "item" },
    gold_from: "run_cypher: species by number of RECORDED_IN edges",
    gold: async (t) => {
      const rows = await cypher<{ id: number; name: string; common: string | null; n: number }>(t, "MATCH (t:Taxon)-[r:RECORDED_IN]->() WITH t, count(r) AS n RETURN t.id AS id, t.name AS name, t.common AS common, n ORDER BY n DESC, name LIMIT 5");
      return top(rows, 1, (r) => r.n, species);
    },
  },
  {
    id: "tiger-mosquito-first-in-europe",
    category: "single records",
    question: "Which European country was the first to record the Asian tiger mosquito (Aedes albopictus)?",
    format: NAME,
    rule: { kind: "item" },
    gold_from: "run_cypher: Aedes albopictus's RECORDED_IN edges into places in the Europe sub-region, earliest first",
    gold: async (t) => {
      const rows = await cypher<{ id: number; name: string; y: number }>(
        t,
        `MATCH (:Taxon {id: ${await speciesId(t, "Aedes albopictus")}})-[r:RECORDED_IN]->(p:Region {subregion: 'Europe'}) RETURN p.id AS id, p.name AS name, r.year AS y ORDER BY y, name LIMIT 5`,
      );
      return top(rows, 1, (r) => r.y, place);
    },
  },
];

/** Compute every gold answer on the graph. Each question starts with a fresh shortlist. */
export async function buildQuestions(host: AgentHost, specs: Spec[] = SPECS): Promise<Question[]> {
  const out: Question[] = [];
  for (const s of specs) {
    const calls: RefCall[] = [];
    const ctx: ToolContext = { host, shortlist: memoryShortlist(), baseUrl: "https://stowaway.byharsh.cv" };
    const tools: GoldTools = {
      host,
      async tool<T>(name: string, input: Record<string, unknown>) {
        calls.push({ name, input });
        return (await runTool(name, input, ctx, () => {})).output as T;
      },
    };
    const { gold: compute, ...rest } = s;
    out.push({ ...rest, gold: await compute(tools), reference_calls: calls });
  }
  return out;
}
