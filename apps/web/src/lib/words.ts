// The words STOWAWAY uses, in plain language. One table: the info tips on the pages (ui/Term.tsx),
// the start page's "Words we use" and the docs glossary all read it, so a word means one thing everywhere.

import { NEAR_KM } from "./near";

export interface Word {
  word: string;
  text: string;
}

export const WORDS = {
  foreign: {
    word: "foreign species",
    text: "A plant, animal, fungus or microbe living outside the area where it is native, almost always because people carried it there.",
  },
  invasive: {
    word: "invasive",
    text: "A foreign species that spreads and causes harm. Many foreign species never do, and STOWAWAY can't tell which will.",
  },
  record: {
    word: "first record",
    text: "The year a species was first written down as found in a new place. STOWAWAY learns from 79,621 of them.",
  },
  route: {
    word: "route",
    text: "A link between two places learned from past records: species found in one were later recorded in the other. It is not a shipping lane, and it doesn't say how they travelled.",
  },
  source: {
    word: "source",
    text: "A place a route starts from: somewhere that has sent species to your place before.",
  },
  moved: {
    word: "moved",
    text: "Of the species in a source but not yet in your place at the start of a ten-year window, how many were first recorded in your place by its end.",
  },
  watchlist: {
    word: "watch list",
    text: "The species not yet recorded in your place that the routes point to most strongly, in order. Only the order matters.",
  },
  score: {
    word: "score",
    text: "The number the routes give each species on a list. A higher score ranks higher. It is not a chance: most species on any list are never recorded within ten years.",
  },
  nearby: {
    word: `within ${NEAR_KM} km`,
    text: `Species already recorded in a place less than ${NEAR_KM} km from yours, but not in yours. Being close is one way species spread.`,
  },
  hub: {
    word: "stepping stone",
    text: "A place many routes run through. A species that reaches one often reaches the places it sends to next.",
  },
  backtest: {
    word: "track record",
    text: "We made lists using only the records up to a past year, then counted how many of those species really were recorded in the next ten years.",
  },
  sealed: {
    word: "sealed forecast",
    text: "Today's lists, fixed and fingerprinted (SHA-256) before anyone can see what happens next, so they can be checked against future records.",
  },
  gbif: {
    word: "GBIF",
    text: "The Global Biodiversity Information Facility, an open database of sightings. STOWAWAY uses it to set aside species already seen in your country.",
  },
  graph: {
    word: "graph",
    text: "Data stored as things (places, species) and the links between them, so questions about routes are quick to answer.",
  },
  relate: {
    word: "Relate",
    text: "Neo4j's graph database that runs inside a program, here inside your browser tab. It answers every question on this site.",
  },
} satisfies Record<string, Word>;

export type WordKey = keyof typeof WORDS;
export const WORD_KEYS = Object.keys(WORDS) as WordKey[];
