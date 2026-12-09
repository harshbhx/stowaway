import { describe, expect, it } from "vitest";
import { explainPrompt, plainAnswer, plainWord, wordFor } from "./explain";

describe("Pip's explanations from the words we use", () => {
  it("finds the word a question is about, preferring the longest phrase", () => {
    expect(wordFor("What is a route?")).toBe("route");
    expect(wordFor('What does "score" mean?')).toBe("score");
    expect(wordFor("what's a sealed forecast")).toBe("sealed");
    expect(wordFor("What does first record mean")).toBe("record");
    expect(wordFor("Explain the watch list")).toBe("watchlist");
    expect(wordFor("Is it invasive?")).toBe("invasive");
    expect(wordFor("within 800 km")).toBe("nearby");
  });

  it("answers an everyday word itself, never sending it to Claude", () => {
    expect(plainWord('What does "the" mean?')).toBe("the");
    expect(plainWord("What does “The” mean?")).toBe("the");
    expect(plainWord("what is of")).toBe("of");
    expect(plainWord("the")).toBe("the");
    expect(plainAnswer("the")).toContain("nothing special");
    // real questions, names and words from the list still go on
    expect(plainWord("Why do most picks miss?")).toBeNull();
    expect(plainWord('What does "Aedes albopictus" mean?')).toBeNull();
    expect(plainWord('What does "the route" mean?')).toBeNull();
    expect(plainWord('What does "ladybird" mean?')).toBeNull();
    expect(wordFor('What does "the" mean?')).toBeNull();
  });

  it("leaves anything else to Claude", () => {
    expect(wordFor("Why do most picks miss?")).toBeNull();
    expect(wordFor("Aedes albopictus")).toBeNull();
    expect(explainPrompt("Why do most picks miss?", "Watch list")).toContain('on the page "Watch list"');
  });
});
