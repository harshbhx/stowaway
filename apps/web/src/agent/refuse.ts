// Questions the graph cannot answer. The graph holds first records (a species, a place, a year) and routes learned
// from them: nothing about harm, cost, control, whether a species is established, or any date after 2023. The built-in
// planner reads those questions here and says so plainly, naming the fact the graph lacks, instead of ranking
// something that looks like an answer. Claude is told the same in the prompt (claude.ts SYSTEM).

export type Decline = "harm" | "control" | "cost" | "established" | "when" | "future" | "past";

export interface Declined {
  why: Decline;
  /** the year the question names, for the dates the graph does not cover */
  year?: number;
}

const LAST_YEAR = 2023;
const FIRST_YEAR = 1980;

/** In order: the first that matches is the one named. */
const RULES: [Exclude<Decline, "future" | "past">, RegExp][] = [
  ["cost", /\b(costs?|costly|price|prices|budget|how much (money|would|will|does|do)|economic (cost|loss|losses|damage|impact|toll)|dollars?|euros?|pounds?)\b|[$€£]\s?\d/i],
  ["control", /\b(eradicat\w*|control(ling)? (it|them|the|a|an|this|that)\b|how (do|can|could|should|to) (i |we |you )?(control|manage|treat|stop|kill|remove|get rid)|get rid of|management (options|methods|plan)|biocontrol|biological control|pesticides?|herbicides?|insecticides?|fungicides?|spray(ing)?|treatments?|quarantine (rules|rule|treatment|requirements?)|legal(ly)?|laws?|regulat\w+|permits?|import (rules|rule|ban|bans))\b|\bhow (to|do i|can i|do we|can we) (control|manage|treat|stop|kill|remove)\b/i],
  ["established", /\b(established|establishing|establishment|breeding|reproducing|self[- ]sustaining|naturali[sz]ed|overwinter\w*|persist\w*|populations?|abundan\w+|how many (are|individuals|of them)|still (there|present|alive)|currently (present|there|living|found)|is (it|that|this) (here|there) (now|yet|already))\b/i],
  ["harm", /\b(harm(ful|s)?|damag(e|es|ing)|impacts?|dangerous|danger|toxic|poisonous|venomous|destructive|devastating|how (bad|serious|severe|damaging|dangerous|big a (threat|problem))|yield loss(es)?|crop loss(es)?|economic(ally)? important|most (harmful|damaging|dangerous))\b/i],
  ["when", /\bwhen (will|would|might|could|should)\b.*\b(arrive|arrives|reach|reaches|get here|get to|turn up|show up|be (recorded|found|seen|detected|here)|appear|invade|come)\b|\b(how soon|by when)\b/i],
];

/** Whether the question asks for something the graph does not hold, and which. */
export function declined(question: string): Declined | null {
  // acting on the shortlist is not a question about the records
  if (/\bshortlist\b/i.test(question)) return null;
  const years = [...question.matchAll(/\b(1[0-9]\d\d|20\d\d|21\d\d)\b/g)].map((m) => Number(m[1]));
  const future = years.find((y) => y > LAST_YEAR);
  if (future !== undefined) return { why: "future", year: future };
  const past = years.find((y) => y < FIRST_YEAR && y >= 1000);
  if (past !== undefined) return { why: "past", year: past };
  for (const [why, re] of RULES) if (re.test(question)) return { why };
  return null;
}

/** Words the rules above leave in a question that are not part of a species' name. */
export const DECLINE_WORDS = new Set(
  `harm harmful harms damage damages damaging impact impacts dangerous danger toxic poisonous venomous destructive devastating bad serious severe
   cost costs costly price budget economic money eradicate eradication eradicated control controlling manage management treat treatment treatments
   kill remove rid pesticide pesticides herbicide insecticide spray legal law laws regulation regulations permit permits ban method methods option options
   effective effectively best way ways established establish establishing establishment breeding reproducing population populations abundance persist
   persists overwinter still alive soon long date month when arrive arrives reach reaches appear invade come show turn up here there`.split(/\s+/),
);

/** What the graph lacks, said plainly, and the nearest thing it can answer. */
export function declineText(d: Declined, o: { place?: string; species?: string }): { missing: string; instead: string } {
  const sp = o.species ?? "a species";
  const where = o.place ?? "a place";
  switch (d.why) {
    case "harm":
      return {
        missing: "The graph holds no harm or impact data, only first records: which species was first recorded where, and in which year. It cannot say how damaging a species is, or compare species by the damage they do.",
        instead: `It can say where ${sp} is already recorded and where it is most likely to be recorded next${o.place ? `, and whether it is already recorded in ${where}` : ""}.`,
      };
    case "control":
      return {
        missing: "The graph holds no control, eradication, treatment or legal information. It has first records and the routes learned from them, nothing about what to do once a species arrives or what the rules require.",
        instead: `It can say whether ${sp} is on ${o.place ? `${where}${where.endsWith("s") ? "'" : "'s"}` : "a place's"} watch list and by which routes it would arrive, so you know what to look for. Your plant-protection office can advise on control and the rules.`,
      };
    case "cost":
      return {
        missing: "The graph holds no cost, price or economic data of any kind. It has first records and routes only.",
        instead: `It can say where ${sp} is already recorded and which places are most likely to record it next.`,
      };
    case "established":
      return {
        missing: "The graph has first records, not establishment. A record says a species was found somewhere in a given year; it does not say whether it breeds there, persists, or is still present.",
        instead: `What it can say is whether ${sp} has a first record in ${where} and in which year, which is the lookup below.`,
      };
    case "when":
      return {
        missing: "The graph ranks which species are most likely to be recorded next, but it holds no timing: it cannot say when a species will arrive, how soon, or in which year.",
        instead: `What it can say is how ${sp} ranks ${o.place ? `for ${where}` : "against the others"} now, and, for a past year, which of that year's picks really arrived in the next ten.`,
      };
    case "future":
      return {
        missing: `The records end in ${LAST_YEAR} (FirstRecords v4.0), so the graph knows nothing about ${d.year}. Its lists rank species by likelihood and carry no year of arrival.`,
        instead: `What it can answer is today's list (records up to ${LAST_YEAR})${o.place ? `, which is the one for ${where} below` : ""}. A past list can be checked against what really happened.`,
      };
    case "past":
      return {
        missing: `The earliest graph the site holds is ${FIRST_YEAR}; it has nothing from ${d.year}.`,
        instead: `What it can answer is the list as it stood in ${FIRST_YEAR}, 1990, 2000, 2010 or today.`,
      };
  }
}
