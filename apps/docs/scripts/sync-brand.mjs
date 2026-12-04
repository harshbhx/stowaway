// Copy brand assets from the repo root so brand/ stays the single source.
import { cpSync, mkdirSync, copyFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const here = fileURLToPath(new URL("..", import.meta.url));
mkdirSync(`${here}public/brand`, { recursive: true });
cpSync(`${root}brand/logo`, `${here}public/brand/logo`, { recursive: true });
cpSync(`${root}brand/gif`, `${here}public/brand/gif`, { recursive: true });
cpSync(`${root}brand/pip`, `${here}public/brand/pip`, { recursive: true });
copyFileSync(`${root}brand/favicon/favicon.svg`, `${here}public/favicon.svg`);
mkdirSync(`${here}app/fonts`, { recursive: true });
for (const f of ["Inter-Latin-Variable.woff2", "Inter-Latin-Italic-Variable.woff2", "GeistMono-Latin-Variable.woff2"]) copyFileSync(`${root}brand/fonts/${f}`, `${here}app/fonts/${f}`);
// brand colours, paints and font names as CSS variables
copyFileSync(`${root}brand/tokens.css`, `${here}app/brand-tokens.css`);
console.log("brand synced");
