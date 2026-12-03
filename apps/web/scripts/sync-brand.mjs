// Copy the brand kit from the repo root into public/ so brand/ stays the single source.
import { cpSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const pub = fileURLToPath(new URL("../public", import.meta.url));
mkdirSync(`${pub}/brand`, { recursive: true });
for (const dir of ["logo", "gif", "social", "favicon"]) cpSync(`${root}/brand/${dir}`, `${pub}/brand/${dir}`, { recursive: true });
copyFileSync(`${root}/brand/favicon/favicon.ico`, `${pub}/favicon.ico`);
copyFileSync(`${root}/brand/favicon/favicon.svg`, `${pub}/favicon.svg`);
copyFileSync(`${root}/brand/favicon/apple-touch-icon.png`, `${pub}/apple-touch-icon.png`);
// the Astryx theme reads brand colours from this generated module, never from hand-typed hex values
const tokens = JSON.parse(readFileSync(`${root}/brand/tokens.json`, "utf8"));
writeFileSync(
  fileURLToPath(new URL("../src/themes/stowaway/brand.generated.ts", import.meta.url)),
  `// Generated from brand/tokens.json by scripts/sync-brand.mjs. Do not edit.\nexport const brand = ${JSON.stringify({ color: tokens.color, font: tokens.font, radius: tokens.radius }, null, 2)} as const;\n`,
);
mkdirSync(`${pub}/brand/fonts`, { recursive: true });
cpSync(`${root}/brand/fonts`, `${pub}/brand/fonts`, { recursive: true });
console.log("brand synced");
