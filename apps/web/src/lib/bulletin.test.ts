import { describe, expect, it } from "vitest";
import type { WatchRow } from "../engine/types";
import { bulletinHref, bulletinLink, bulletinRows, fetchSignals, readSignalsFeed } from "./bulletin";

const row = (id: number, via: [string, number][], extra: Partial<WatchRow> = {}): WatchRow =>
  ({ id, name: `Genus s${id}`, common: id % 2 ? `Common ${id}` : null, gbifKey: null, group: "insects", fine: "Beetles", score: 1 / id, spread: via.length, firstSeen: 1990, possiblyNative: false, via: via.map(([place, q], i) => ({ place, placeId: i, q, since: 2000 })), ...extra }) as WatchRow;

describe("the bulletin's rows", () => {
  const ranked = Array.from({ length: 14 }, (_, i) => row(i + 1, [["France", 0.1 + i / 100], ["Italy", 0.3], ["Greece", 0.05], ["Chad", 0.01]]));
  it("takes the top ten, each with its three strongest source places", () => {
    const { rows } = bulletinRows(ranked);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({ rank: 1, id: 1, common: "Common 1", alreadyIn: ["Italy", "France", "Greece"], routes: 4 });
    expect(rows[9].rank).toBe(10);
  });
  it("names the places most of them would come from, most first", () => {
    const { sources } = bulletinRows(ranked);
    expect(sources[0]).toEqual({ place: "Italy", species: 10 });
    expect(sources).toHaveLength(4);
  });
});

const FEED = `<?xml version="1.0"?>\n<feed xmlns="http://www.w3.org/2005/Atom"><updated>2026-12-08T04:00:00Z</updated><title>x</title>
<entry><title>Lantana (Lantana camara): GBIF record in Spain, 2 Mar 2026</title><link rel="related" href="https://www.gbif.org/occurrence/search?taxon_key=1&amp;country=ES"/></entry>
<entry><title>Tom &amp; Jerry: record</title></entry></feed>`;

describe("early signals", () => {
  it("reads a place's Atom feed", () => {
    const s = readSignalsFeed(FEED)!;
    expect(s.ranAt).toBe("2026-12-08T04:00:00Z");
    expect(s.items.map((i) => i.title)).toEqual(["Lantana (Lantana camara): GBIF record in Spain, 2 Mar 2026", "Tom & Jerry: record"]);
    expect(readSignalsFeed("<html></html>")).toBeNull();
  });
  it("is null, not an error, when the feed can't be had", async () => {
    const no = (async () => { throw new Error("offline"); }) as unknown as typeof fetch;
    expect(await fetchSignals(80, no)).toBeNull();
    const html = (async () => new Response("<html></html>", { headers: { "content-type": "text/html" } })) as unknown as typeof fetch;
    expect(await fetchSignals(80, html)).toBeNull();
    const down = (async () => new Response("later", { status: 503, headers: { "content-type": "text/plain" } })) as unknown as typeof fetch;
    expect(await fetchSignals(80, down)).toBeNull();
    const ok = (async () => new Response(FEED, { headers: { "content-type": "application/atom+xml; charset=utf-8" } })) as unknown as typeof fetch;
    expect((await fetchSignals(80, ok))?.items).toHaveLength(2);
  });
});

describe("links", () => {
  it("uses the short link for today's list of everything, the list's address otherwise", () => {
    expect(bulletinLink(80, 2023, null)).toBe("https://stowaway.byharsh.cv/s/80");
    expect(bulletinLink(80, 2000, "insects")).toBe("https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects");
    expect(bulletinHref(80, 2023, null)).toBe("/bulletin?place=80&year=2023&group=all");
  });
});
