// Every colour pair the interface relies on meets WCAG 2.2 in both modes. DESIGN.md prints the same table.
import { describe, expect, it } from "vitest";
import { stowawayTheme } from "./stowaway.js";
import { brand } from "./brand.generated";
import { INK_ON, type Paint } from "../../ui/paints";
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

// Markings on containers: big stencilled numbers need 3:1 on their paint (large text); the small label sits on
// a dark plate, which needs 4.5:1 against chalk whatever the paint underneath.
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

describe("scanner amber", () => {
  it("score bars and the selected row's edge are at least 3:1 on a board, dark and light", () => {
    expect(ratio(brand.color.lamp, brand.color.board)).toBeGreaterThanOrEqual(3);
    expect(ratio(brand.color.lampInk, brand.color.card)).toBeGreaterThanOrEqual(3);
  });
  it("step numerals are at least 3:1 on the page, dark and light", () => {
    expect(ratio(brand.color.lamp, brand.color.ink)).toBeGreaterThanOrEqual(3);
    expect(ratio(brand.color.lampInk, brand.color.mist)).toBeGreaterThanOrEqual(3);
  });
});

describe("container paints", () => {
  for (const [name, paint] of Object.entries(brand.paint) as [Paint, string][]) {
    const marking = INK_ON.includes(name) ? brand.color.ink : brand.color.paper;
    it(`${name}: stencilled numbers are at least 3:1`, () => {
      expect(ratio(marking, paint)).toBeGreaterThanOrEqual(3);
    });
  }
  it("the label plate is at least 4.5:1 against chalk on the lightest paint", () => {
    // plate = ink at 85% over the paint
    const over = (paint: string) => "#" + [1, 3, 5].map((i) => Math.round(0.85 * parseInt(brand.color.ink.slice(i, i + 2), 16) + 0.15 * parseInt(paint.slice(i, i + 2), 16)).toString(16).padStart(2, "0")).join("");
    for (const paint of Object.values(brand.paint)) expect(ratio(brand.color.paper, over(paint))).toBeGreaterThanOrEqual(4.5);
  });
});
