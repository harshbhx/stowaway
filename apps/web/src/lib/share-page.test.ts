// Shared links: every place with a sealed list gets a page whose preview names its own top three, and
// the words agree with the sealed forecast's extract (quick.json) they were made from.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listPath, sharePage, sharePath, type ShareIndex } from "./share-page";
import { TODAY } from "./lists";

const read = (p: string) => JSON.parse(readFileSync(new URL(`../../public/${p}`, import.meta.url), "utf8"));
const index = read("og/index.json") as ShareIndex;
const quick = read("graph/quick.json") as { sha256: string; sealedOn: string; asOf: number; lists: Record<string, [number, number][]>; species: Record<string, [string, string | null]> };
const places = read("graph/places.json") as { id: number; name: string }[];
const O = "https://stowaway.byharsh.cv";

describe("share pages", () => {
  it("were made from the sealed forecast the site serves, for today's lists", () => {
    expect(index.sha256).toBe(quick.sha256);
    expect(index.sealedOn).toBe(quick.sealedOn);
    expect(index.asOf).toBe(quick.asOf);
    expect(index.asOf).toBe(TODAY);
    expect(Object.keys(index.places).sort()).toEqual(Object.keys(quick.lists).sort());
  });

  it("name each place's top three, everyday names first", () => {
    for (const p of places) {
      const card = index.places[p.id];
      if (!card) continue;
      expect(card.name).toBe(p.name);
      for (const [id] of quick.lists[p.id].slice(0, 3)) {
        const [sci, common] = quick.species[id];
        expect(card.description).toContain(common ?? sci);
      }
    }
  });

  it("carry the place's card and words, and send visitors on to its list", () => {
    const html = sharePage("80", index, O)!;
    expect(html).toContain(`<meta property="og:image" content="${O}/og/place-80.png">`);
    expect(html).toContain(`<meta property="og:url" content="${O}${sharePath(80)}">`);
    expect(html).toContain(`<title>${index.places["80"].title}</title>`);
    expect(html).toContain(`url=${listPath(80, TODAY).replace(/&/g, "&amp;")}`);
    expect(listPath(80, TODAY)).toBe("/watch?place=80&year=2023&group=all");
  });

  it("escape what they quote", () => {
    const ix: ShareIndex = { ...index, places: { "1": { name: 'A "B" & <C>', title: "T <x>", description: 'D "q"', alt: "a&b" } } };
    const html = sharePage("1", ix, O)!;
    expect(html).not.toMatch(/<x>|<C>/);
    expect(html).toContain("&quot;q&quot;");
  });

  it("make nothing for a place with no sealed list", () => {
    expect(sharePage("99999", index, O)).toBeNull();
  });
});
