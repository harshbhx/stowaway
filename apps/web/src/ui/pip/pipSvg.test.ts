import { describe, expect, it } from "vitest";
import { pipSvg, PIP_MOODS } from "./pipSvg";
import { WORDS, WORD_KEYS } from "../../lib/words";

describe("Pip", () => {
  it.each(PIP_MOODS)("draws the %s mood, in and out of the crate", (mood) => {
    for (const crate of [false, true]) {
      const s = pipSvg({ mood, crate });
      expect(s.startsWith("<svg")).toBe(true);
      expect(s).toContain(`data-mood="${mood}"`);
      expect(s).toContain('aria-hidden="true"');
      expect(s).not.toMatch(/NaN|undefined/);
      // tags balance: every opening group closes
      expect(s.match(/<g[ >]/g)?.length).toBe(s.match(/<\/g>/g)?.length);
    }
  });

  it("only shows the crate when asked", () => {
    expect(pipSvg({ crate: true })).toContain("pip-crate");
    expect(pipSvg()).not.toContain("pip-crate");
  });

  it("never carries text: numbers and warnings belong to the page", () => {
    for (const mood of PIP_MOODS) expect(pipSvg({ mood, crate: true })).not.toMatch(/<text/);
  });

  it("refuses a mood it doesn't have", () => {
    expect(() => pipSvg({ mood: "angry" as never })).toThrow(/no mood/);
  });
});

describe("words", () => {
  it("defines every word in a sentence or two, without hype", () => {
    for (const k of WORD_KEYS) {
      const w = WORDS[k];
      expect(w.text.length).toBeGreaterThan(40);
      expect(w.text.length).toBeLessThan(260);
      expect(w.text).not.toMatch(/!|revolution|seamless|magic|AI-powered/i);
    }
  });
});

describe("Pip's static files", () => {
  it("match the drawing (rerun scripts/pip-export.mts after changing Pip)", async () => {
    const { readFileSync } = await import("node:fs");
    const { pipFiles } = await import("./pipFiles.ts");
    for (const [name, svg] of pipFiles()) {
      expect(readFileSync(new URL(`../../../../../brand/pip/${name}`, import.meta.url), "utf8"), name).toBe(svg);
    }
  });
});

describe("the docs glossary", () => {
  it("says what the site's word list says, word for word", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync(new URL("../../../../docs/content/docs/words.mdx", import.meta.url), "utf8");
    for (const k of WORD_KEYS) expect(page, k).toContain(WORDS[k].text);
    expect(page).toContain(`${WORD_KEYS.length === 14 ? "Fourteen" : WORD_KEYS.length} words`);
  });
});
