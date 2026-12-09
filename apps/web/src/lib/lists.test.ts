// rankList with the GBIF accepted-key correction (results/gbif-accepted.json): a species the store's synonym key missed
// is set aside for its own place only, and shows the accepted-key record count.
import { describe, expect, it } from "vitest";
import correction from "../../../../results/gbif-accepted.json";
import type { QueryResult, SeenRow, WatchRow } from "../engine/types";
import { fetchList, rankList, type Evidence, type ListHost } from "./lists";

const row = (id: number, possiblyNative = false): WatchRow => ({ id, name: `S${id}`, common: null, gbifKey: null, group: "plants", fine: "", score: 1 / id, spread: 0, firstSeen: 2000, possiblyNative, via: [] });
const ev = (place: number, rows: SeenRow[] = []): Evidence => ({ rows: new Map(rows.map((r) => [r.id, r])), result: {} as QueryResult, place });

const sets = correction.setAside as Record<string, number[]>;
const [place, other] = Object.keys(sets).filter((p) => sets[p].length);
const id = sets[place][0];
const elsewhere = Object.keys(sets).find((p) => !sets[p].includes(id));

describe("rankList with the correction", () => {
  it("sets aside a taxon the correction names for this place, though the store's SEEN_IN has nothing", () => {
    const got = rankList([row(1), row(id), row(2)], ev(Number(place)), 20);
    expect(got.ranked.map((r) => r.id)).toEqual([1, 2]);
    expect(got.there.map((r) => r.id)).toEqual([id]);
  });
  it("keeps the same taxon on the list of a place the correction does not name it for", () => {
    const p = elsewhere ?? "-1";
    expect(sets[p]?.includes(id) ?? false).toBe(false);
    const got = rankList([row(1), row(id)], ev(Number(p)), 20);
    expect(got.ranked.map((r) => r.id)).toEqual([1, id]);
    expect(got.there).toEqual([]);
  });
  it("still sets aside what the store's SEEN_IN says, and leaves non-Today lists (no evidence) alone", () => {
    const seen = ev(-1, [{ id: 5, gbifKey: "1", checked: true, records: 12, scope: "country" }]);
    expect(rankList([row(5), row(6)], seen, 20).ranked.map((r) => r.id)).toEqual([6]);
    expect(rankList([row(1), row(id)], null, 20, Number(place)).ranked.map((r) => r.id)).toEqual([1, id]);
  });
  it("takes the place from the Evidence, or from the optional argument", () => {
    expect(rankList([row(id)], ev(-1), 20, Number(place)).there.map((r) => r.id)).toEqual([id]);
  });
  it("has records for every pair, at or above the threshold", () => {
    for (const p of Object.keys(sets)) {
      expect(sets[p].length).toBe((correction.records as Record<string, number[]>)[p].length);
      expect((correction.records as Record<string, number[]>)[p].every((n) => n >= correction.minRecords)).toBe(true);
    }
    expect(other === undefined || other !== place).toBe(true);
  });
});

describe("fetchList with the correction", () => {
  it("shows the accepted-key count for a corrected pair", async () => {
    const watch = [row(id), row(1)];
    const host: ListHost = {
      routes: async () => true,
      seen: async () => true,
      query: (async (name: string) => ({ rows: name === "watchlist" ? watch : [{ id: 1, gbifKey: "1", checked: true, records: 0, scope: "country" }, { id, gbifKey: "2", checked: true, records: 0, scope: "country" }], ms: 0 })) as unknown as ListHost["query"],
    };
    const got = await fetchList({ place: Number(place), year: 2023, group: null }, host);
    expect(got.seen?.rows.get(id)?.records).toBe((correction.records as Record<string, number[]>)[place][0]);
    expect(got.seen?.rows.get(1)?.records).toBe(0);
    expect(rankList(got.rows, got.seen).there.map((r) => r.id)).toEqual([id]);
  });
});
