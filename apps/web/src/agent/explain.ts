// "What does this mean?": Pip answers from the words STOWAWAY uses (lib/words.ts) when the question is about
// one of them, at once and with no model. Anything else goes to Claude (ui/pip/ExplainDrawer.tsx).
import { WORDS, WORD_KEYS, type WordKey } from "../lib/words";

/** Other ways people write the same word. Kept specific: a common word like "list" would match too much. */
const ALSO: Partial<Record<WordKey, string[]>> = {
  foreign: ["foreign species", "alien species", "non-native", "nonnative", "exotic species"],
  invasive: ["invasive species", "invasives"],
  record: ["first records", "first recorded", "first record"],
  route: ["routes", "route"],
  source: ["source place", "sources"],
  moved: ["moved", "species moved"],
  watchlist: ["watch lists", "watchlist", "watch list"],
  score: ["scores", "score"],
  nearby: ["800 km", "within 800", "nearby"],
  hub: ["stepping stones", "stepping-stone", "hubs", "hub"],
  backtest: ["back-test", "backtest", "track record", "past lists"],
  sealed: ["sealed forecasts", "sealed", "sha-256", "fingerprinted"],
  gbif: ["gbif"],
  graph: ["graph database", "graph"],
  relate: ["relate"],
};

const norm = (s: string) => ` ${s.toLowerCase().replace(/[“”"'’?.!,:;()]/g, " ").replace(/\s+/g, " ").trim()} `;

/** The word from lib/words.ts a question is about, if it is about one: the longest phrase that appears in it. */
export function wordFor(question: string): WordKey | null {
  const q = norm(question);
  let best: { key: WordKey; len: number } | null = null;
  for (const key of WORD_KEYS) {
    for (const phrase of [WORDS[key].word, ...(ALSO[key] ?? [])]) {
      const p = norm(phrase);
      if (q.includes(p) && (!best || p.length > best.len)) best = { key, len: p.length };
    }
  }
  return best?.key ?? null;
}

/** What Claude is asked when Pip has to look further than the word list. */
export function explainPrompt(question: string, page: string): string {
  return `In plain words, for someone new to STOWAWAY, answer this: ${question}\n\nThey are on the page "${page}". Answer in at most four short sentences. Look something up only if a number or a name is needed, and never invent one.`;
}

/** Everyday words that have nothing STOWAWAY-specific to explain. Asking a model what "the" means would cost money
    and say nothing; a word in lib/words.ts is answered from there first (wordFor), and the rest of these here. */
const PLAIN = new Set(
  ("a an the and or but nor so yet if then than as of at by for in into on onto to from with without within about over under up down out off " +
    "is am are was were be been being do does did has have had it its this that these those there here he she they them we you i me my our your " +
    "not no yes what which who whom whose when where why how all any each some such very can could will would shall should may might must " +
    "one two also just only more most much many other another same own too").split(" "),
);

/** The one word a question is about, when the question is just "What does "<word>" mean?" about an everyday word. */
export function plainWord(question: string): string | null {
  const quoted = /["“”']([^"“”']+)["“”']/.exec(question)?.[1] ?? question.replace(/^\s*(what\s+(does|is|are)|explain|define)\s+/i, "").replace(/\s+mean\??\s*$/i, "");
  const w = quoted.toLowerCase().replace(/[^a-z\s'-]/g, "").trim();
  return w && !/\s/.test(w) && PLAIN.has(w) ? w : null;
}

/** Pip's answer for an everyday word: said plainly, and no model is asked. */
export function plainAnswer(word: string): string {
  return `**"${word}"** is an everyday word, with nothing special about it on this site. Select a word STOWAWAY uses, like route, score or watch list, and I'll explain it.`;
}
