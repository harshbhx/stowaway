// The name layer's check: does a text contain a real species name (scientific or common), a real place name or a
// GBIF taxon key? Used three ways: on every prompt and tool description before a run, on every tool result before
// it goes back to the model (a hit stops the run), and on the whole dry-run transcript in the tests. The model's own
// words are scanned too, but only reported: a model that names a real species is guessing, not being told.
import type { Core } from "../../engine/graph";

export interface NameIndex {
  /** normalised name (lower case, words joined by one space) -> what it is */
  names: Map<string, string>;
  maxWords: number;
  /** GBIF taxon keys of 6 digits or more, as strings (shorter ones can't be told apart from counts in a text scan) */
  gbif: Set<string>;
  /** names that are also a label the model is allowed to see (a continent or sub-region), never reported */
  allowed: Set<string>;
}

const words = (s: string) => s.toLowerCase().normalize("NFC").split(/[^\p{L}]+/u).filter(Boolean);

/** Every name in the dataset. Labels the model may see (continents, sub-regions, groups) are allowed. */
export function nameIndex(core: Core, allowedLabels: string[] = []): NameIndex {
  const names = new Map<string, string>();
  let maxWords = 1;
  const add = (name: string, what: string) => {
    const w = words(name);
    if (!w.length) return;
    // one-letter "names" (an abbreviation) can't be told apart from a code's letter
    if (w.length === 1 && w[0].length < 3) return;
    names.set(w.join(" "), what);
    maxWords = Math.max(maxWords, w.length);
  };
  for (const r of core.regions) add(r[1], `place ${r[1]}`);
  for (const t of core.taxa) {
    add(t[1], `species ${t[1]}`);
    if (t[4]) add(t[4], `common name ${t[4]} (${t[1]})`);
  }
  const gbif = new Set(core.taxa.map((t) => t[5]).filter((k) => k && k.length >= 6));
  const allowed = new Set(allowedLabels.map((l) => words(l).join(" ")));
  return { names, maxWords, gbif, allowed };
}

/** The real names and GBIF keys in a text, each once. */
export function findLeaks(text: string, idx: NameIndex): string[] {
  const found = new Set<string>();
  const w = words(text);
  for (let i = 0; i < w.length; i++) {
    let phrase = "";
    for (let n = 1; n <= idx.maxWords && i + n <= w.length; n++) {
      phrase = n === 1 ? w[i] : `${phrase} ${w[i + n - 1]}`;
      const hit = idx.names.get(phrase);
      if (hit && !idx.allowed.has(phrase)) found.add(hit);
    }
  }
  // whole integers only: not the digits after a decimal point, not part of a code like S12345
  for (const m of text.matchAll(/(?<![\d.A-Za-z])\d{6,}(?![\d])/g)) if (idx.gbif.has(m[0])) found.add(`GBIF key ${m[0]}`);
  return [...found];
}

export class LeakError extends Error {}
