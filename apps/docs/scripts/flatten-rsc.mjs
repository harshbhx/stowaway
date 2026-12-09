// Next 16's static export writes a page's prefetch data for the optional catch-all route in a folder,
// out/docs/judges/__next.docs/$oc$slug/__PAGE__.txt, but the browser asks for the flat name,
// out/docs/judges/__next.docs.$oc$slug.__PAGE__.txt. Without the flat copy every prefetch is a 404
// (an HTML fallback on the live site) and each click in the docs is a full page load.
// This writes the flat copy next to each folder, so links open at once.
import { copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../out', import.meta.url));
if (!existsSync(out)) throw new Error('run next build first');

const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

let copied = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith('__next.')) {
      for (const f of files(p)) {
        const flat = join(dir, `${name}.${relative(p, f).split(sep).join('.')}`);
        if (!existsSync(flat)) {
          copyFileSync(f, flat);
          copied++;
        }
      }
    } else walk(p);
  }
};
walk(out);
console.log(`prefetch data: ${copied} flat copies written`);
