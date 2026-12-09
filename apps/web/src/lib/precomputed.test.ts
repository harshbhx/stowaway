// The precomputed answers (public/precomputed/) are the live engine's answers: the same queries on the same graph,
// for a sample of places, years and groups, give the same rows; and a file expands back to the lists the pages rank.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { nodeHost, type NodeHost } from "../engine/nodeHost";
import type { PlaceRow } from "./data";
import { fetchList, rankList, type FetchedList } from "./lists";
import { compactDetails, compactList, compactMap, compactTrack, expandPlace, listKey, type CommonFile, type PlaceFile, type StoryFile } from "./precomputed";
import { computeDetails, computeHubs, computeLastTime, computeMap, computeStory } from "./views";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const dir = `${root}apps/web/public/precomputed/`;
const graphDir = `${root}apps/web/public/graph/`;
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;
const SAMPLE = [80, 118].filter((id) => existsSync(`${dir}${id}.json`));
const CASES: [number, string | null][] = [[2023, null], [2023, "insects"], [2000, null], [1990, "plants"], [1980, "other"]];
/** the same answer, ignoring how long Relate took */
const strip = (x: unknown) => JSON.parse(JSON.stringify(x, (k, v) => (k === "ms" || k === "seenMs" ? undefined : v)));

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
