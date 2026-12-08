import { describe, expect, it } from "vitest";
import { explainPrompt, wordFor } from "./explain";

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

  it("leaves anything else to Claude", () => {
    expect(wordFor("Why do most picks miss?")).toBeNull();
    expect(wordFor("Aedes albopictus")).toBeNull();
    expect(explainPrompt("Why do most picks miss?", "Watch list")).toContain('on the page "Watch list"');
  });
});
