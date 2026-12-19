// The glossary states facts as well as meanings: a count of first records, a distance. These tests keep those in step
// with the data and the queries, and keep each word defined once. (Tone and the docs page: ui/pip/pipSvg.test.ts.)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NEAR_KM } from "./near";
import { WORDS, WORD_KEYS } from "./words";

const scorecard = JSON.parse(readFileSync(new URL("../../public/graph/scorecard.json", import.meta.url), "utf8")) as {
  data: { records: number; species: number; places: number };
};

describe("the glossary", () => {
  it("defines each word once", () => {
    const words = WORD_KEYS.map((k) => WORDS[k].word.toLowerCase());
    expect(new Set(words).size).toBe(words.length);
  });

  it("writes each definition as whole sentences", () => {
    for (const k of WORD_KEYS) {
      const { text } = WORDS[k];
      expect(text, k).toMatch(/^[A-Z0-9]/);
      expect(text, k).toMatch(/[.)]$/);
    }
  });

  it("states only counts the data holds", () => {
    const counts = new Set([scorecard.data.records, scorecard.data.species, scorecard.data.places].map((n) => n.toLocaleString("en")));
    for (const k of WORD_KEYS) {
      for (const n of WORDS[k].text.match(/\b\d{1,3}(?:,\d{3})+\b/g) ?? []) expect(counts, `${k}: ${n}`).toContain(n);
    }
    expect(WORDS.record.text).toContain(scorecard.data.records.toLocaleString("en"));
  });

  it("gives the nearby radius the queries use", () => {
    expect(WORDS.nearby.word).toBe(`within ${NEAR_KM} km`);
    expect(WORDS.nearby.text).toContain(`${NEAR_KM} km`);
  });
});
