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

// The GRIIS check (results/griis.json): a species on the country's GRIIS checklist is set aside like 10 or more GBIF records.
import griis from "../../../../results/griis.json";
import { GBIF_CHECKED_LABEL, dayLabel, griisChecklist, onGriis, setAsideByFix } from "./lists";

const gp = griis.places as unknown as Record<string, { ids: number[]; dataset: string }>;
const gplace = Number(Object.keys(gp).find((p) => gp[p].ids.length > 2));
const gid = gp[String(gplace)].ids[0];
const nogriis = Number(Object.keys(gp).find((p) => !gp[p].ids.includes(gid)));

describe("rankList with the GRIIS checklist", () => {
  it("sets a species aside when the place's checklist lists it, with no GBIF records at all", () => {
    const seen = ev(gplace, [{ id: gid, gbifKey: "1", checked: true, records: 0, scope: "country" }]);
    const got = rankList([row(1000000), row(gid), row(1000001)], seen, 20);
    expect(got.ranked.map((r) => r.id)).toEqual([1000000, 1000001]);
    expect(got.there.map((r) => r.id)).toEqual([gid]);
  });
  it("leaves it on the list of a place whose checklist does not list it, and on lists with no evidence (not Today's)", () => {
    expect(onGriis(nogriis, gid)).toBe(false);
    expect(rankList([row(gid)], ev(nogriis), 20).ranked.map((r) => r.id)).toEqual([gid]);
    expect(rankList([row(gid)], null, 20, gplace).ranked.map((r) => r.id)).toEqual([gid]);
  });
  it("marks the evidence row and counts as one of the later checks the sealed forecast lacks", async () => {
    const host: ListHost = {
      routes: async () => true,
      seen: async () => true,
      query: (async (name: string) => ({ rows: name === "watchlist" ? [row(gid)] : [{ id: gid, gbifKey: "1", checked: true, records: 0, scope: "country" }], ms: 0 })) as unknown as ListHost["query"],
    };
    const got = await fetchList({ place: gplace, year: 2023, group: null }, host);
    expect(got.seen?.rows.get(gid)?.griis).toBe(true);
    expect(setAsideByFix(gplace, gid)).toBe(true);
    expect(griisChecklist(gplace)?.url).toBe(`https://www.gbif.org/dataset/${gp[String(gplace)].dataset}`);
  });
  it("says when GBIF was asked", () => {
    expect(dayLabel("2026-12-02T22:23:31+00:00")).toBe("2 Dec 2026");
    expect(GBIF_CHECKED_LABEL).toBe("2 Dec 2026");
  });
});
