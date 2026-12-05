// Writes dist/s/<id>/index.html for every place with a share card (public/og/index.json): a static page
// whose preview is that place's list, and which sends visitors on to the list (src/lib/share-page.ts).
// Runs after `vite build`, as part of `pnpm build`.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { sharePage } from "../src/lib/share-page.ts";

const web = new URL("../", import.meta.url);
const index = JSON.parse(readFileSync(new URL("public/og/index.json", web), "utf8"));
const origin = process.env.SITE_ORIGIN || "https://stowaway.byharsh.cv";
let n = 0;
for (const id of Object.keys(index.places)) {
  const html = sharePage(id, index, origin);
  if (!html) continue;
  const dir = new URL(`dist/s/${id}/`, web);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL("index.html", dir), html);
  n++;
}
console.log(`share pages: ${n}`);
