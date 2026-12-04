// Place names inside sentences take "the" where English needs it, and only there.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { the } from "./names";

const places = JSON.parse(readFileSync(new URL("../../public/graph/places.json", import.meta.url), "utf8")) as { name: string }[] | { places: { name: string }[] };
const names = (Array.isArray(places) ? places : places.places).map((p) => p.name);

describe("the()", () => {
  it("adds the article to the names that take it", () => {
    for (const n of ["United Kingdom", "United States of America", "Netherlands", "Philippines", "Canary Islands", "Czech Republic", "Isle of Man", "Virgin Islands (British)", "Gambia"])
      expect(the(n)).toBe(`the ${n}`);
  });

  it("leaves the rest alone", () => {
    for (const n of ["India", "Spain", "Christmas Island", "Norfolk Island", "Saint Vincent and the Grenadines", "South Georgia and the South Sandwich Islands", "Hawaii"])
      expect(the(n)).toBe(n);
  });

  it("knows every place in the graph", () => {
    expect(names.length).toBe(267);
    const withThe = names.filter((n) => the(n) !== n);
    // a new place that takes "the" belongs in this count, and in TAKES_THE if no pattern covers it
    expect(withThe.length).toBe(39);
  });
});
