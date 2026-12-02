// Every colour pair the interface relies on meets WCAG 2.2 in both modes. DESIGN.md prints the same table.
import { describe, expect, it } from "vitest";
import { stowawayTheme } from "./stowaway.js";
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
