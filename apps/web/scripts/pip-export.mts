// Write Pip as static SVG files into brand/pip/, for the docs and anyone using the brand kit.
//   node --experimental-strip-types apps/web/scripts/pip-export.mts
// src/ui/pip/pipSvg.test.ts checks the files still match the drawing, so rerun this after changing Pip.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PIP_MOODS } from "../src/ui/pip/pipSvg.ts";
import { pipFiles } from "../src/ui/pip/pipFiles.ts";

const out = fileURLToPath(new URL("../../../brand/pip/", import.meta.url));
mkdirSync(out, { recursive: true });
for (const [name, svg] of pipFiles()) writeFileSync(`${out}${name}`, svg);
console.log(`wrote ${pipFiles().length} files for ${PIP_MOODS.length} moods to brand/pip/`);
