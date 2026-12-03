// quick.json, the landing page's instant answer, is a faithful extract of the sealed forecast file.
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const raw = readFileSync(`${root}results/forecasts-2023.json`);
const sealed = JSON.parse(raw.toString()) as { sealedOn: string; lists: { place: number; group: string; picks: [number, number][] }[] };
const quick = JSON.parse(readFileSync(`${root}apps/web/public/graph/quick.json`, "utf8")) as { sha256: string; sealedOn: string; species: Record<string, [string, string | null, string, string]>; lists: Record<string, [number, number][]> };

describe("quick.json", () => {
  it("names the sealed file it came from by its published hash", () => {
    expect(quick.sha256).toBe(createHash("sha256").update(raw).digest("hex"));
    expect(quick.sha256).toBe("33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5");
    expect(quick.sealedOn).toBe(sealed.sealedOn);
  });
  it("holds each place's sealed top 10 for all species, in order, with every species named", () => {
    const all = sealed.lists.filter((l) => l.group === "all");
    expect(Object.keys(quick.lists)).toHaveLength(all.length);
    for (const l of all) {
      expect(quick.lists[l.place].map(([id]) => id)).toEqual(l.picks.slice(0, 10).map(([id]) => id));
      for (const [id] of quick.lists[l.place]) expect(quick.species[id]?.[0]).toBeTruthy();
    }
  });
});
