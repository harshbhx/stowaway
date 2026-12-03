// Country shapes for the map, from Natural Earth through world-atlas (110m), with each country's ISO 3166
// alpha-2 code added so the map can match a shape to a place in the graph (places.json has iso2).
// Run it only when world-atlas changes:  node scripts/countries.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import countries from "i18n-iso-countries";

const require = createRequire(import.meta.url);
const topo = JSON.parse(readFileSync(require.resolve("world-atlas/countries-110m.json"), "utf8"));
let missing = 0;
for (const g of topo.objects.countries.geometries) {
  const iso2 = (g.id && countries.numericToAlpha2(g.id)) || { Kosovo: "XK", Somaliland: "SO", "N. Cyprus": "CY" }[g.properties.name];
  if (!iso2) missing++;
  g.properties = { name: g.properties.name, iso2: iso2 ?? null };
  delete g.id;
}
const out = new URL("../public/graph/countries.json", import.meta.url);
writeFileSync(out, JSON.stringify(topo));
console.log(`${topo.objects.countries.geometries.length} countries, ${missing} without a code, ${Math.round(readFileSync(out).length / 1024)} KB`);
