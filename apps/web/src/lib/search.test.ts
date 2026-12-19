import { describe, expect, it } from "vitest";
import { toFulltext } from "./search";

describe("toFulltext", () => {
  it("needs every word, and takes the last one as a prefix", () => {
    expect(toFulltext("Asian tiger mos")).toBe("asian AND tiger AND mos*");
    expect(toFulltext("aedes")).toBe("aedes*");
  });

  it("drops the characters the index reads as syntax", () => {
    expect(toFulltext('aedes (albopictus) "tiger" -x')).toBe("aedes AND albopictus AND tiger AND x*");
    expect(toFulltext("Avena sativa × sterilis")).toBe("avena AND sativa AND sterilis*");
  });

  it("gives nothing to search for when nothing was typed", () => {
    expect(toFulltext("")).toBeNull();
    expect(toFulltext("  ()  ")).toBeNull();
  });

  // The index keeps accented words whole ("dorée", "Forsskål"): splitting them at the accent finds nothing.
  it("keeps accented words whole", () => {
    expect(toFulltext("flavescence dorée")).toBe("flavescence AND dorée*");
    expect(toFulltext("Forsskål")).toBe("forsskål*");
  });
});
