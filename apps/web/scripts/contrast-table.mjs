// Print the theme's measured contrast pairs as a Markdown table (used in DESIGN.md).
import { build } from "vite";
const out = await build({ logLevel: "silent", build: { write: false, ssr: true, rollupOptions: { input: new URL("../src/themes/stowaway/contrast.ts", import.meta.url).pathname } } });
const code = (Array.isArray(out) ? out[0] : out).output[0].code;
const mod = await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
const { stowawayTheme } = await import("../src/themes/stowaway/stowaway.js");
console.log("| Pair | Needs | Dark | Light |\n| --- | --- | --- | --- |");
for (const [what, fg, bgs, min] of mod.PAIRS) {
  const r = (m) => mod.contrast(stowawayTheme.tokens, fg, bgs, m).toFixed(1);
  console.log(`| ${what} | ${min}:1 | ${r("dark")}:1 | ${r("light")}:1 |`);
}
