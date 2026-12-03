// Writes public/graph/quick.json: the top 10 of each place's sealed forecast for all species
// (results/forecasts-2023.json), with names, so the landing page can answer before Relate has built
// the graph in the tab. The live query replaces it and is checked against it. The sealed file is only
// read, never changed: its SHA-256 is recorded here so the page can say which file it came from.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const raw = readFileSync(new URL("results/forecasts-2023.json", root));
const sealed = JSON.parse(raw);
const core = JSON.parse(readFileSync(new URL("apps/web/public/graph/core.json", root), "utf8"));
const byId = new Map(core.taxa.map((t) => [t[0], t]));
const lists = {};
const used = new Set();
for (const l of sealed.lists) {
  if (l.group !== "all") continue;
  lists[l.place] = l.picks.slice(0, 10).map(([id, score]) => [id, Number(score.toFixed(4))]);
  for (const [id] of lists[l.place]) used.add(id);
}
const species = {};
for (const id of [...used].sort((a, b) => a - b)) {
  const t = byId.get(id);
  if (!t) throw new Error(`species ${id} in the sealed forecast is not in core.json`);
  species[id] = [t[1], t[4] || null, core.groups[t[2]], core.taxaGroups[t[3]]];
}
const out = { source: "results/forecasts-2023.json", sha256: createHash("sha256").update(raw).digest("hex"), sealedOn: sealed.sealedOn, asOf: sealed.asOf, species, lists };
writeFileSync(new URL("apps/web/public/graph/quick.json", root), JSON.stringify(out));
console.log(`quick.json: ${Object.keys(lists).length} places, ${used.size} species`);
