// The precomputed answers (public/precomputed/) are the live engine's answers: the same queries on the same graph,
// for a sample of places, years and groups, give the same rows; and a file expands back to the lists the pages rank.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { nodeHost, type NodeHost } from "../engine/nodeHost";
import type { PlaceRow } from "./data";
import { fetchList, GBIF_MIN_RECORDS, rankList, type FetchedList } from "./lists";
import { compactDetails, compactList, compactMap, compactReveal, compactRules, compactSources, compactTrack, expandPlace, listKey, type CommonFile, type PlaceFile, type StoryFile } from "./precomputed";
import { computeDetails, computeHubs, computeLastTime, computeListSources, computeMap, computeReveal, computeRules, computeStory } from "./views";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const dir = `${root}apps/web/public/precomputed/`;
const graphDir = `${root}apps/web/public/graph/`;
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;
const SAMPLE = [80, 118].filter((id) => existsSync(`${dir}${id}.json`));
const CASES: [number, string | null][] = [[2023, null], [2023, "insects"], [2000, null], [1990, "plants"], [1980, "other"]];
/** the same answer, ignoring how long Relate took */
const strip = (x: unknown) => JSON.parse(JSON.stringify(x, (k, v) => (k === "ms" || k === "seenMs" ? undefined : v)));
/** files made before Reveal was precomputed have none */
const hasReveal = (place: number) => SAMPLE.includes(place) && !!readJson<PlaceFile>(`${dir}${place}.json`).reveal;

describe.skipIf(!SAMPLE.length)("precomputed answers", () => {
  let host: NodeHost;
  beforeAll(async () => {
    host = nodeHost({ graphDir, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
    await host.ready();
  });

  for (const place of SAMPLE) {
    for (const [year, group] of CASES) {
      it(`place ${place}, ${year}, ${group ?? "all"}: the same list as the live engine`, async () => {
        const file = readJson<PlaceFile>(`${dir}${place}.json`);
        const live = compactList(await fetchList({ place, year, group }, host), {});
        expect(strip(file.lists[listKey(year, group)])).toEqual(strip(live));
      });
    }
  }

  it("the overview's routes, track record and the map's routes are the live engine's", async () => {
    const place = SAMPLE[0];
    const file = readJson<PlaceFile>(`${dir}${place}.json`);
    expect(strip(file.details)).toEqual(strip(compactDetails(await computeDetails(host, place))));
    expect(file.lastTime).toEqual(compactTrack(await computeLastTime(host, place)));
    for (const year of [2023, 2000]) expect(strip(file.maps[year])).toEqual(strip(compactMap(await computeMap(host, { place, year }, { hubs: false }))));
    const common = readJson<CommonFile>(`${dir}common.json`);
    expect(common.hubs["2000"].rows).toEqual((await computeHubs(host, 2000)).rows);
  });

  // Reveal and the two simple rules' lists, as the watch list shows them: Spain's 2000 insects (the demo) and a sample
  // of other places, years and groups
  const REVEAL: [number, number, string | null][] = [[80, 2000, "insects"], [80, 1990, null], [80, 2010, "plants"], [118, 1980, "other"], [118, 2000, null]];
  for (const [place, year, group] of REVEAL.filter(([p]) => SAMPLE.includes(p))) {
    it.skipIf(!hasReveal(place))(`place ${place}, ${year}, ${group ?? "all"}: the same Reveal and rules' lists as the live engine`, async () => {
      const file = readJson<PlaceFile>(`${dir}${place}.json`);
      const ask = { place, year, group, fine: null };
      const rules = await computeRules(host, ask);
      expect(strip(file.rules![listKey(year, group)])).toEqual(strip(compactRules(rules, {})));
      const live = await computeReveal(host, ask, await fetchList(ask, host), rules);
      expect(strip(file.reveal![listKey(year, group)])).toEqual(strip(compactReveal(live)));
    });
  }

  it.skipIf(!hasReveal(80))("Spain's 2000 insects reveal as the page shows them: the tiger mosquito arrived in 2004, and the file expands to the live tallies", async () => {
    const file = readJson<PlaceFile>(`${dir}80.json`);
    const e = expandPlace(file, readJson<CommonFile>(`${dir}common.json`).hubs, readJson<PlaceRow[]>(`${graphDir}places.json`));
    const ask = { place: 80, year: 2000, group: "insects", fine: null };
    const got = e.reveals.find(([a]) => a.year === 2000 && a.group === "insects")![1];
    const rules = e.rules.find(([a]) => a.year === 2000 && a.group === "insects")![1];
    const list = await fetchList(ask, host);
    const live = await computeReveal(host, ask, list, await computeRules(host, ask));
    expect(got.arrived.get(rankList(list.rows, list.seen).ranked[0].id)).toBe(2004);
    expect([got.arrived.size, got.size.size, got.neighbour.size]).toEqual([live.arrived.size, live.size.size, live.neighbour.size]);
    expect(got.result.params).toEqual(live.result.params);
    // the rules' rows carry their names, for the page
    expect(rules.size.rows.every((r) => r.name && r.group)).toBe(true);
    // and today's rules' lists are there too (no Reveal: the ten years haven't passed)
    expect(file.rules![listKey(2023, null)]?.s).toHaveLength(20);
    expect(file.reveal![listKey(2023, null)]).toBeUndefined();
  });

  // the map's "Your list": where a list's top 100 come from (queries/list_sources.cypher), Germany's today among them
  const SOURCES: [number, number, string | null][] = [[67, 2023, null], [80, 2023, null], [80, 2000, "insects"], [118, 1990, "plants"]];
  for (const [place, year, group] of SOURCES) {
    it.skipIf(!existsSync(`${dir}${place}.json`) || !readJson<PlaceFile>(`${dir}${place}.json`).sources)(`place ${place}, ${year}, ${group ?? "all"}: the map's "Your list" is the live engine's`, async () => {
      const file = readJson<PlaceFile>(`${dir}${place}.json`);
      const live = await computeListSources(host, { place, year, group });
      expect(strip(file.sources![listKey(year, group)])).toEqual(strip(compactSources(live)));
      if (place === 67 && year === 2023 && group === null) {
        // and it expands to the rows the map shows, names from places.json
        const e = expandPlace(file, readJson<CommonFile>(`${dir}common.json`).hubs, readJson<PlaceRow[]>(`${graphDir}places.json`));
        const got = e.sources.find(([a]) => a.year === 2023 && a.group === null)![1];
        expect(got.rows.slice(0, 7).map((r) => r.name)).toEqual(["Serbia", "Netherlands", "Hungary", "Slovenia", "Croatia", "Italy", "Switzerland"]);
        expect(got.rows.slice(0, 10).map((r) => r.name)).toContain("Austria");
        expect(strip(got.rows)).toEqual(strip(live.rows));
      }
      if (place === 80 && year === 2023 && group === null) {
        // the overview's "Most of the list would come from" names these three, not the strongest single routes
        // (Slovenia, Belarus and Croatia), which is what it used to say
        const top = file.sources![listKey(year, group)].rows.filter((r) => r[1] > 0).slice(0, 3).map((r) => r[0]);
        const names = readJson<PlaceRow[]>(`${graphDir}places.json`);
        expect(top.map((id) => names.find((p) => p.id === id)!.name)).toEqual(["United Arab Emirates", "Slovenia", "Switzerland"]);
      }
    });
  }

  it.skipIf(!SAMPLE.includes(80) || !readJson<PlaceFile>(`${dir}80.json`).few)("a few GBIF records (1 to 9) are kept only for species the graph has none of in the country", async () => {
    const file = readJson<PlaceFile>(`${dir}80.json`);
    const few = Object.entries(file.few!).map(([id, n]) => [Number(id), n]);
    expect(few.length).toBeGreaterThan(0);
    expect(few.every(([, n]) => n >= 1 && n < GBIF_MIN_RECORDS)).toBe(true);
    // the western corn rootworm: one record in Spain
    expect(file.few!["8490"]).toBe(1);
    await host.seen(80);
    const seen = await host.query<{ id: number; records: number; checked: boolean }>("seen_in", { place: 80, ids: few.map(([id]) => id) });
    expect(seen.rows.every((r) => r.records === 0 && r.checked)).toBe(true);
  });

  it.skipIf(!existsSync(`${dir}story.json`))("the start page's story is the live engine's: the same five insects and arrival years", async () => {
    const file = readJson<StoryFile>(`${dir}story.json`);
    const live = await computeStory(host, file.rows.length);
    expect(strip(file.rows)).toEqual(strip(live.rows));
    expect(file.arrived).toEqual([...live.arrived]);
  });

  it("a file expands back to the lists the pages show: the same top 20, set-aside and possibly native species", async () => {
    const place = SAMPLE[0];
    const file = readJson<PlaceFile>(`${dir}${place}.json`);
    const e = expandPlace(file, readJson<CommonFile>(`${dir}common.json`).hubs, readJson<PlaceRow[]>(`${graphDir}places.json`));
    const ids = (got: FetchedList) => {
      const r = rankList(got.rows, got.seen);
      return { ranked: r.ranked.map((x) => x.id), there: r.there.map((x) => x.id), natives: r.natives.map((x) => x.id) };
    };
    for (const [ask, got] of e.lists.filter(([a]) => a.year === 2023 || a.year === 2000)) {
      const live = await fetchList(ask, host);
      expect(ids(got)).toEqual(ids(live));
      // and what a row says: its names, its routes in, in words
      const r = rankList(live.rows, live.seen).ranked[0];
      if (r) expect(got.rows.find((x) => x.id === r.id)).toEqual(r);
    }
  });
});
