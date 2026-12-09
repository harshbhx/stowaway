// Computes the answers the first screens show, for every place, with the same graph and the same code as the tab
// (lib/views.ts and lib/lists.ts on engine/nodeHost.ts), and writes them to public/precomputed/ (lib/precomputed.ts
// says what is in a file). Run by scripts/precompute.mts; re-run only when the exported graph changes.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { nodeHost } from "../engine/nodeHost";
import type { Place } from "../engine/types";
import { YEARS } from "../lib/data";
import { fetchList } from "../lib/lists";
import { compactDetails, compactList, compactMap, compactTrack, FORMAT, GROUPS, listKey, type CommonFile, type PlaceFile } from "../lib/precomputed";
import { computeDetails, computeHubs, computeLastTime, computeMap } from "../lib/views";

export interface Options {
  webDir: string;
  /** only these places (default: every place) */
  places?: number[];
  /** this process's share of the places: [index, count] */
  shard?: [number, number];
  /** write common.json too */
  common?: boolean;
  log: (line: string) => void;
}

export async function main(o: Options): Promise<void> {
  const graphDir = join(o.webDir, "public", "graph");
  const out = join(o.webDir, "public", "precomputed");
  mkdirSync(out, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(graphDir, "manifest.json"), "utf8")) as { sha256: string };
  const host = nodeHost({ graphDir, wasmPath: createRequire(join(o.webDir, "package.json")).resolve("@relate/relate-wasm/relate_bg.wasm"), onProgress: o.log });
  const all = (JSON.parse(readFileSync(join(graphDir, "places.json"), "utf8")) as Place[]).map((p) => p.id).sort((a, b) => a - b);
  let ids = o.places ?? all;
  if (o.shard) ids = ids.filter((_, i) => i % o.shard![1] === o.shard![0]);
  const t0 = performance.now();
  await host.ready();
  // every capsule's routes and all of GBIF's evidence, once, so each place below only asks
  for (const y of YEARS) await host.routes(y);
  await host.seen();
  o.log(`graph ready in ${((performance.now() - t0) / 1000).toFixed(0)} s; ${ids.length} places to do`);

  if (o.common) {
    const hubs: CommonFile["hubs"] = {};
    for (const y of YEARS) {
      const h = await computeHubs(host, y);
      hubs[y] = { rows: h.rows, ms: Math.round(h.ms * 10) / 10 };
    }
    const file: CommonFile = { v: FORMAT, sha: manifest.sha256, hubs };
    writeFileSync(join(out, "common.json"), JSON.stringify(file));
  }

  for (const [n, place] of ids.entries()) {
    const t = performance.now();
    const file: PlaceFile = { v: FORMAT, sha: manifest.sha256, place, species: {}, lists: {}, details: { routes: [], near: 0, ms: 0 }, lastTime: { none: true }, maps: {} };
    let y2000 = null;
    for (const year of YEARS) {
      for (const group of GROUPS) {
        const got = await fetchList({ place, year, group }, host);
        file.lists[listKey(year, group)] = compactList(got, file.species);
        if (year === 2000 && group === null) y2000 = got;
      }
    }
    file.details = compactDetails(await computeDetails(host, place));
    file.lastTime = compactTrack(await computeLastTime(host, place, y2000 ?? undefined));
    for (const year of YEARS) file.maps[year] = compactMap(await computeMap(host, { place, year }, { hubs: false }));
    writeFileSync(join(out, `${place}.json`), JSON.stringify(file));
    o.log(`${n + 1}/${ids.length} place ${place} in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  }
}
