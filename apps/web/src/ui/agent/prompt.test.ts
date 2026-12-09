// The question box's words and wiring (ui/agent/prompt.ts): the questions it suggests, where a question is sent, who
// it says will answer, and the "/" key. The suggestions are also checked against the built-in planner, so each one is a
// question it can answer without Claude.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse, type PlaceName } from "../../agent/planner";
import { answerer, answererOnAsk, askHref, isEditable, isSlash, starters } from "./prompt";

const places = JSON.parse(readFileSync(fileURLToPath(new URL("../../../public/graph/places.json", import.meta.url)), "utf8")) as PlaceName[];

describe("the suggested questions", () => {
  it("name the visitor's place, the way a sentence does", () => {
    expect(starters("Spain")).toEqual(["What should Spain watch for next?", "Was Spain's 2000 list right?", "Where will the Asian tiger mosquito go next?"]);
    expect(starters("United Kingdom")[0]).toBe("What should the United Kingdom watch for next?");
    expect(starters("United Kingdom")[1]).toBe("Was the United Kingdom's 2000 list right?");
  });

  it("ask about the visitor's country before the place is known", () => {
    expect(starters(null)[0]).toBe("What should my country watch for next?");
  });

  it("are each a question the built-in planner can answer, and draw three different things", () => {
    const kinds = starters("Spain").map((q) => parse(q, places).kind);
    expect(kinds).toEqual(["place", "check", "species"]);
    for (const name of ["United Kingdom", "Netherlands", "New Zealand"]) {
      const [next, check] = starters(name).map((q) => parse(q, places));
      expect(next).toMatchObject({ kind: "place", place: { name } });
      expect(check).toMatchObject({ kind: "check", place: { name }, year: 2000 });
    }
  });

  it("read a question about routes into a place as a question about that place", () => {
    expect(parse("Which routes bring the most species into Spain?", places)).toMatchObject({ kind: "place", place: { name: "Spain" } });
  });
});

describe("sending a question", () => {
  it("goes to Ask with the question and the place", () => {
    expect(askHref("  What should Spain watch for next? ", 80)).toBe("/ask?q=What+should+Spain+watch+for+next%3F&place=80");
    const u = new URL(askHref("Was Spain's 2000 list right?", 80), "https://x.test");
    expect(u.searchParams.get("q")).toBe("Was Spain's 2000 list right?");
    expect(u.searchParams.get("place")).toBe("80");
  });

  it("leaves the place out when there is none yet", () => {
    expect(askHref("Hello", null)).toBe("/ask?q=Hello");
  });
});

describe("who answers", () => {
  it("says where answers come from while the site hasn't answered, then who will answer", () => {
    expect(answerer(null)).toEqual({ tone: "checking", text: "Answers come from graph lookups you can see." });
    expect(answerer({ available: true, models: ["claude-sonnet-5-5", "claude-haiku-5-5"] })).toEqual({ tone: "claude", text: "Claude Sonnet 5.5 answers, from graph lookups you can see." });
    expect(answerer({ available: false, models: [] })).toEqual({ tone: "planner", text: "The built-in planner answers, from graph lookups you can see." });
    // a site that says it is on but names no model is not trusted to answer
    expect(answerer({ available: true, models: [] }).tone).toBe("planner");
  });

  it("on Ask, names the model and whose key it runs on", () => {
    expect(answererOnAsk("Claude Sonnet 5.5", true).text).toBe("Claude Sonnet 5.5 answers on the site's key");
    expect(answererOnAsk("Claude Haiku 5.5", false).text).toBe("Claude Haiku 5.5 answers with your key");
    expect(answererOnAsk(null, true)).toEqual({ tone: "planner", text: "The built-in planner answers (no model)" });
  });

  it("never states a number of its own", () => {
    const lines = [answerer(null), answerer({ available: false, models: [] })].map((a) => a.text);
    for (const l of lines) expect(l).not.toMatch(/\d/);
  });
});

describe("the / key", () => {
  const key = (k: string, target: EventTarget | null = null, mods: Partial<KeyboardEvent> = {}) => ({ key: k, metaKey: false, ctrlKey: false, altKey: false, target, ...mods });
  it("jumps to the box from the page, but types a / in a field", () => {
    expect(isSlash(key("/"))).toBe(true);
    expect(isSlash(key("/", null, { ctrlKey: true }))).toBe(false);
    expect(isSlash(key("a"))).toBe(false);
    expect(isEditable(null)).toBe(false);
  });
});
