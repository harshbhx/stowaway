// Copy the brand kit from the repo root into public/ so brand/ stays the single source.
import { cpSync, mkdirSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const pub = fileURLToPath(new URL("../public", import.meta.url));
mkdirSync(`${pub}/brand`, { recursive: true });
for (const dir of ["logo", "gif", "social", "favicon"]) cpSync(`${root}/brand/${dir}`, `${pub}/brand/${dir}`, { recursive: true });
copyFileSync(`${root}/brand/favicon/favicon.ico`, `${pub}/favicon.ico`);
copyFileSync(`${root}/brand/favicon/favicon.svg`, `${pub}/favicon.svg`);
copyFileSync(`${root}/brand/favicon/apple-touch-icon.png`, `${pub}/apple-touch-icon.png`);
copyFileSync(`${root}/brand/tokens.css`, fileURLToPath(new URL("../src/styles/tokens.css", import.meta.url)));
console.log("brand synced");
