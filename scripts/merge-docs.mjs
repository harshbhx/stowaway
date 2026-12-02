// Merge the static docs export into the site build, so one deploy serves both:
// the app at /, the docs at /docs, docs search at /api/search, and llms.txt for agents.
import { cpSync, existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const docs = `${root}apps/docs/out`;
const web = `${root}apps/web/dist`;
if (!existsSync(docs) || !existsSync(web)) throw new Error("build apps/docs and apps/web first");
const skip = new Set(["index.html", "index.txt", "404.html", "favicon.svg", "brand"]);
for (const entry of readdirSync(docs)) {
  if (skip.has(entry)) continue;
  cpSync(`${docs}/${entry}`, `${web}/${entry}`, { recursive: true });
}
console.log("docs merged into apps/web/dist");
