// Every colour pair the interface relies on meets WCAG 2.2 in both modes. DESIGN.md prints the same table.
import { describe, expect, it } from "vitest";
import { stowawayTheme } from "./stowaway.js";
import { brand } from "./brand.generated";
import { PAIRS, contrast, type Mode } from "./contrast";

const tokens = (stowawayTheme as { tokens: Record<string, string> }).tokens;

describe("STOWAWAY theme contrast", () => {
  for (const mode of ["dark", "light"] as Mode[]) {
    for (const [what, fg, bgs, min] of PAIRS) {
      it(`${mode}: ${what} is at least ${min}:1`, () => {
        expect(contrast(tokens, fg, bgs, mode)).toBeGreaterThanOrEqual(min);
      });
    }
  }
});

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

// Label colours mark a group or a method as a dot, a bar or a line: graphics, so 3:1 on every surface they sit on.
describe("label colours", () => {
  for (const [name, paint] of Object.entries(brand.paint)) {
    it(`${name} is at least 3:1 on the dark page and its cards`, () => {
      expect(ratio(paint, brand.color.canvas)).toBeGreaterThanOrEqual(3);
      expect(ratio(paint, brand.color.surface1)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe("the forecast and the outcome", () => {
  it("score bars and the globe's routes (accent) are at least 3:1 on a dark card and on paper", () => {
    expect(ratio(brand.color.accent, brand.color.surface1)).toBeGreaterThanOrEqual(3);
    expect(ratio(brand.color.accent, brand.color.paper1)).toBeGreaterThanOrEqual(3);
  });
  it("the arrived mark is at least 3:1 on a dark card, and its ink on paper", () => {
    expect(ratio(brand.color.arrived, brand.color.surface1)).toBeGreaterThanOrEqual(3);
    expect(ratio(brand.color.arrivedInk, brand.color.paper1)).toBeGreaterThanOrEqual(3);
  });
});
