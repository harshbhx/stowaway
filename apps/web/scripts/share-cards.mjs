// Writes one share card per place, public/og/place-<id>.png (1200 x 630), and public/og/index.json with
// the words of a shared link's preview (the static /s/<id> pages, src/lib/share-page.ts). A card shows the top three of
// the place's sealed forecast (public/graph/quick.json, an extract of results/forecasts-2023.json), by
// everyday name where there is one, and where the place is on the site's own dotted map.
//   pnpm --filter @stowaway/web cards        (needs the built quick.json: pnpm build first)
// Set CHROME=/path/to/chrome to use an installed browser. The cards are committed, like brand/.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { longDate } from "../src/lib/data.ts";
import { the } from "../src/lib/names.ts";

const root = new URL("../../../", import.meta.url);
const pub = new URL("apps/web/public/", root);
const read = (p) => JSON.parse(readFileSync(new URL(p, pub), "utf8"));
const quick = read("graph/quick.json");
const places = read("graph/places.json");
const land = read("graph/land.json");
const font = (f) => readFileSync(new URL(`brand/fonts/${f}`, root)).toString("base64");
const lockup = readFileSync(new URL("brand/logo/lockup-dark.svg", root), "utf8");
const T = JSON.parse(readFileSync(new URL("brand/tokens.json", root), "utf8")).color;

const label = ([name, common]) => common ?? name;   // common names are stored capitalised

// Equal Earth, as the film draws it: the place sits on the site's own land dots
const project = (lon, lat, w) => {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const th = Math.asin(M * Math.sin(p)), t2 = th * th, t6 = t2 * t2 * t2;
  const x = (l * Math.cos(th)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
  const y = th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  const k = w / (2 * 2.7066);
  return [x * k, -y * k];
};
const MAP_W = 470, MAP_H = 244;
const dots = [];
for (let i = 0; i < land.length; i += 2) { const [x, y] = project(land[i] / 10, land[i + 1] / 10, MAP_W); dots.push(`<circle cx="${(x + MAP_W / 2).toFixed(1)}" cy="${(y + MAP_H / 2).toFixed(1)}" r="1.15"/>`); }
const mapSvg = (p) => {
  const [x, y] = project(p.lon, p.lat, MAP_W);
  const cx = (x + MAP_W / 2).toFixed(1), cy = (y + MAP_H / 2).toFixed(1);
  return `<svg width="${MAP_W}" height="${MAP_H}" viewBox="0 0 ${MAP_W} ${MAP_H}"><g fill="${T.hairlineStrong}">${dots.join("")}</g><circle cx="${cx}" cy="${cy}" r="18" fill="none" stroke="${T.accentHover}" stroke-width="2" opacity=".55"/><circle cx="${cx}" cy="${cy}" r="7" fill="${T.accentHover}"/></svg>`;
};
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const page = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: Inter; src: url(data:font/woff2;base64,${font("Inter-Latin-Variable.woff2")}) format("woff2"); font-weight: 100 900; }
@font-face { font-family: Inter; font-style: italic; src: url(data:font/woff2;base64,${font("Inter-Latin-Italic-Variable.woff2")}) format("woff2"); font-weight: 100 900; }
@font-face { font-family: "Geist Mono"; src: url(data:font/woff2;base64,${font("GeistMono-Latin-Variable.woff2")}) format("woff2"); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: ${T.canvas}; color: ${T.ink}; font-family: Inter, sans-serif; overflow: hidden; }
#card { position: relative; width: 1200px; height: 630px; padding: 56px 64px; }
.logo svg { height: 40px; width: auto; display: block; }
h1 { margin-top: 40px; font-size: 62px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.04; max-width: 610px; }
h1.long { font-size: 50px; }
.sub { margin-top: 14px; font-size: 23px; color: ${T.inkSubtle}; max-width: 600px; line-height: 1.35; }
ol { list-style: none; padding: 0; margin-top: 30px; display: grid; gap: 12px; max-width: 1060px; }
li { display: flex; gap: 18px; align-items: baseline; font-size: 29px; font-weight: 500; }
li b { width: 28px; color: ${T.inkTertiary}; font-weight: 500; font-variant-numeric: tabular-nums; }
li i { font-weight: 500; }
li span.g { font-size: 20px; color: ${T.inkSubtle}; margin-left: 4px; }
.map { position: absolute; right: 48px; top: 64px; }
.foot { position: absolute; left: 64px; right: 64px; bottom: 44px; display: flex; justify-content: space-between; align-items: baseline; font-size: 20px; color: ${T.inkSubtle}; }
.foot .url { font-family: "Geist Mono", monospace; font-size: 24px; color: ${T.inkMuted}; }
</style></head><body><div id="card"></div></body></html>`;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
const out = new URL("og/", pub);
mkdirSync(out, { recursive: true });
const index = { source: quick.source, sha256: quick.sha256, sealedOn: quick.sealedOn, asOf: quick.asOf, places: {} };
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await tab.setContent(page);
  await tab.evaluate(() => document.fonts.ready);
  for (const p of places) {
    const list = quick.lists[p.id];
    if (!list) continue;
    const top = list.slice(0, 3).map(([id]) => quick.species[id]);
    const name = the(p.name);
    const html = `<div class="logo">${lockup}</div>
      <h1${name.length > 16 ? ' class="long"' : ""}>Expected in ${esc(name)} next</h1>
      <div class="sub">The foreign species most likely to be recorded there next, from a Relate graph of every first record</div>
      <ol>${top.map((s, i) => `<li><b>${i + 1}</b>${s[1] ? esc(label(s)) : `<i>${esc(s[0])}</i>`}<span class="g">${esc((s[3] || s[2]).toLowerCase())}</span></li>`).join("")}</ol>
      <div class="map">${mapSvg(p)}</div>
      <div class="foot"><span>Sealed forecast, ${longDate(quick.sealedOn)}. Most picks miss; the site shows how often.</span><span class="url">stowaway.byharsh.cv</span></div>`;
    await tab.evaluate((h) => { document.getElementById("card").innerHTML = h; }, html);
    await tab.screenshot({ path: new URL(`place-${p.id}.png`, out).pathname, type: "png" });
    index.places[p.id] = {
      name: p.name,
      title: `Expected in ${name} next: STOWAWAY`,
      description: `Most likely to be recorded in ${name} next: ${top.map((s) => label(s)).join(", ")}. From a Relate graph of 79,621 first records; its past lists are checked against what really arrived.`,
      alt: `Expected in ${name} next: ${top.map((s, i) => `${i + 1}, ${label(s)}`).join("; ")}`,
    };
  }
} finally {
  await browser.close();
}
writeFileSync(new URL("index.json", out), JSON.stringify(index));
// Down to a 64-colour palette (text on a flat dark card survives it), about a fifth of the size. Needs
// Python with Pillow; without it the cards stay as Chrome wrote them.
try {
  execFileSync("python3", ["-c", "import sys,glob;from PIL import Image\nfor f in glob.glob(sys.argv[1]+'/place-*.png'):\n Image.open(f).convert('RGB').quantize(64,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).save(f,optimize=True)", out.pathname], { stdio: "inherit" });
} catch { console.warn("share cards: Pillow not found, left uncompressed"); }
console.log(`share cards: ${Object.keys(index.places).length} places`);
