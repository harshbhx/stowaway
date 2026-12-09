// Computes the answers the first screens show, for every place, with the same graph and the same code as the tab
// (lib/views.ts and lib/lists.ts on engine/nodeHost.ts), and writes them to public/precomputed/ (lib/precomputed.ts
// says what is in a file). Run by scripts/precompute.mts; re-run only when the exported graph changes.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { nodeHost } from "../engine/nodeHost";
import type { Place } from "../engine/types";
import { YEARS } from "../lib/data";
import { CHECKS, fetchList, GBIF_MIN_RECORDS, TODAY } from "../lib/lists";
import { compactDetails, compactList, compactMap, compactReveal, compactRules, compactSources, compactTrack, FORMAT, GROUPS, listKey, type CommonFile, type PlaceFile, type StoryFile } from "../lib/precomputed";
import { computeDetails, computeHubs, computeLastTime, computeListSources, computeMap, computeReveal, computeRules, computeStory, type Names } from "../lib/views";

export interface Options {
  webDir: string;
  /** only these places (default: every place) */
  places?: number[];
  /** this process's share of the places: [index, count] */
  shard?: [number, number];
  /** write common.json and story.json too */
  common?: boolean;
  /** write only story.json (the start page's story needs only the 2000 routes: quick) */
  storyOnly?: boolean;
  log: (line: string) => void;
}

/** GBIF's country counts below the threshold, which the graph leaves out (SEEN_IN holds 10 or more records), from the
 *  committed cache SEEN_IN was built from: "<GBIF key> <country code>" -> records, for the keys GBIF was asked about.
 *  Species whose stored key was a synonym's (results/gbif-accepted.json) are left out: their count is under the
 *  wrong key. */
function gbifBelowThreshold(root: string): { counts: Map<string, number>; remapped: Set<number> } {
  const asked = new Set(readFileSync(join(root, "data", "gbif", "checked.txt"), "utf8").split(/\s+/).filter(Boolean));
  const counts = new Map<string, number>();
  for (const line of readFileSync(join(root, "data", "gbif", "occurrences_by_country.csv"), "utf8").split(/\r?\n/).slice(1)) {
    const [key, iso, n] = line.split(",");
    if (key && iso && asked.has(key) && /^\d+$/.test(n ?? "") && Number(n) > 0 && Number(n) < GBIF_MIN_RECORDS) counts.set(`${key} ${iso}`, Number(n));
  }
  const accepted = JSON.parse(readFileSync(join(root, "results", "gbif-accepted.json"), "utf8")) as { remapped: Record<string, unknown> };
  return { counts, remapped: new Set(Object.keys(accepted.remapped).map(Number)) };
}

export async function main(o: Options): Promise<void> {
  const graphDir = join(o.webDir, "public", "graph");
  const out = join(o.webDir, "public", "precomputed");
  mkdirSync(out, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(graphDir, "manifest.json"), "utf8")) as { sha256: string };
  const host = nodeHost({ graphDir, wasmPath: createRequire(join(o.webDir, "package.json")).resolve("@relate/relate-wasm/relate_bg.wasm"), onProgress: o.log });
  const placeRows = JSON.parse(readFileSync(join(graphDir, "places.json"), "utf8")) as Place[];
  const all = placeRows.map((p) => p.id).sort((a, b) => a - b);
  const gbif = gbifBelowThreshold(join(o.webDir, "..", ".."));
  let ids = o.places ?? all;
  if (o.shard) ids = ids.filter((_, i) => i % o.shard![1] === o.shard![0]);
  const t0 = performance.now();
  await host.ready();
  /** the start page's story: Spain's 2000 insect list, its top five and what arrived by 2010 */
  const writeStory = async () => {
    const st = await computeStory(host, 5);
    const file: StoryFile = { v: FORMAT, sha: manifest.sha256, rows: st.rows, arrived: [...st.arrived], ms: Math.round(st.ms * 10) / 10 };
    writeFileSync(join(out, "story.json"), JSON.stringify(file));
    o.log(`story.json written in ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  };
  if (o.storyOnly) return writeStory();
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
    await writeStory();
  }

  for (const [n, place] of ids.entries()) {
    const t = performance.now();
    const file: PlaceFile = { v: FORMAT, sha: manifest.sha256, checks: CHECKS, place, species: {}, lists: {}, details: { routes: [], near: 0, ms: 0 }, lastTime: { none: true }, maps: {} };
    let y2000 = null;
    // the species' names the rules' lists need, from the lists' own rows first (species_card for the rest)
    const known = new Map<number, Names>();
    file.rules = {};
    file.reveal = {};
    file.sources = {};
    for (const year of YEARS) {
      for (const group of GROUPS) {
        const ask = { place, year, group, fine: null };
        const got = await fetchList(ask, host);
        file.lists[listKey(year, group)] = compactList(got, file.species);
        if (year === 2000 && group === null) y2000 = got;
        for (const r of got.rows) known.set(r.id, { name: r.name, common: r.common, gbifKey: r.gbifKey, group: r.group, fine: r.fine });
        const rules = await computeRules(host, ask, known);
        file.rules[listKey(year, group)] = compactRules(rules, file.species);
        if (year !== TODAY) file.reveal[listKey(year, group)] = compactReveal(await computeReveal(host, ask, got, rules));
        // the map's "Your list": where this list's top 100 come from
        file.sources[listKey(year, group)] = compactSources(await computeListSources(host, { place, year, group }));
        // today's lists: a species GBIF holds a few records of in the country, too few to set it aside
        const p = placeRows.find((x) => x.id === place);
        if (year === TODAY && got.seen && p?.gbif && p.iso2) {
          for (const [id] of file.lists[listKey(year, group)].rows) {
            const s = got.seen.rows.get(id);
            const n = gbif.counts.get(`${file.species[id][2]} ${p.iso2}`);
            if (s && s.checked && !s.records && !gbif.remapped.has(id) && n) (file.few ??= {})[id] = n;
          }
        }
      }
    }
    file.details = compactDetails(await computeDetails(host, place));
    file.lastTime = compactTrack(await computeLastTime(host, place, y2000 ?? undefined));
    for (const year of YEARS) file.maps[year] = compactMap(await computeMap(host, { place, year }, { hubs: false }));
    writeFileSync(join(out, `${place}.json`), JSON.stringify(file));
    o.log(`${n + 1}/${ids.length} place ${place} in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  }
}
