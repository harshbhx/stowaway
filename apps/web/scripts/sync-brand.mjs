// Copy the brand kit from the repo root into public/ so brand/ stays the single source.
import { cpSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const pub = fileURLToPath(new URL("../public", import.meta.url));
mkdirSync(`${pub}/brand`, { recursive: true });
for (const dir of ["logo", "gif", "social", "favicon", "pip"]) cpSync(`${root}/brand/${dir}`, `${pub}/brand/${dir}`, { recursive: true });
copyFileSync(`${root}/brand/favicon/favicon.ico`, `${pub}/favicon.ico`);
copyFileSync(`${root}/brand/favicon/favicon.svg`, `${pub}/favicon.svg`);
copyFileSync(`${root}/brand/favicon/apple-touch-icon.png`, `${pub}/apple-touch-icon.png`);
// the Astryx theme reads brand colours from this generated module, never from hand-typed hex values
const tokens = JSON.parse(readFileSync(`${root}/brand/tokens.json`, "utf8"));
writeFileSync(
  fileURLToPath(new URL("../src/themes/stowaway/brand.generated.ts", import.meta.url)),
  `// Generated from brand/tokens.json by scripts/sync-brand.mjs. Do not edit.\nexport const brand = ${JSON.stringify({ color: tokens.color, paint: tokens.paint, font: tokens.font, radius: tokens.radius }, null, 2)} as const;\n`,
);
// the animated mark, inline: its layers go into a component and its keyframes into one stylesheet,
// so the site plays exactly the loop that brand/logo/mark-animated-*.svg and brand/gif/mark.gif show
const live = readFileSync(`${root}/brand/logo/mark-animated-dark.svg`, "utf8");
const keyframes = live.match(/<style>([\s\S]*?)<\/style>/)[1];
const layers = live.replace(/^[\s\S]*?<\/style>/, "").replace(/<\/svg>\s*$/, "");
writeFileSync(
  fileURLToPath(new URL("../src/ui/mark.generated.ts", import.meta.url)),
  `// Generated from brand/logo/mark-animated-dark.svg by scripts/sync-brand.mjs. Do not edit.\nexport const MARK_LAYERS = ${JSON.stringify(layers)};\n`,
);
writeFileSync(
  fileURLToPath(new URL("../src/styles/mark.generated.css", import.meta.url)),
  `/* Generated from brand/logo/mark-animated-dark.svg by scripts/sync-brand.mjs. Do not edit. */\n${keyframes}\n`,
);
// brand colours, paints and font stacks as CSS variables for the hand-written stylesheet
copyFileSync(`${root}/brand/tokens.css`, fileURLToPath(new URL("../src/styles/brand.generated.css", import.meta.url)));
mkdirSync(`${pub}/brand/fonts`, { recursive: true });
cpSync(`${root}/brand/fonts`, `${pub}/brand/fonts`, { recursive: true });
console.log("brand synced");
