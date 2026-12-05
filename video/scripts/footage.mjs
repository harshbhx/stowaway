// Films the real site for the film: the built app (apps/web/dist, served by `vite preview`), in headless
// Chrome, one frame at a time on a virtual clock, so every recording is exact however slow the machine is.
//
//   (cd ../apps/web && pnpm build && pnpm exec vite preview --port 4173 --host 127.0.0.1)
//   node scripts/footage.mjs                  # every clip, into public/clips/<clip>.mp4
//   node scripts/footage.mjs --only reveal    # one clip
//   node scripts/footage.mjs --look           # one screenshot per clip's start, to plan a shot
//
// The graph itself loads in a Web Worker, which keeps real time; the page around it runs on the virtual
// clock. While the worker loads, frames are taken further apart in real time, so a first visit's loading
// plays faster than it really took. The film tags that clip "loading sped up".
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.resolve(root, "../apps/web/package.json"));
const { chromium } = require("playwright");
const SITE = process.env.FILM_SITE || "http://127.0.0.1:4173";
const CHROME = process.env.FILM_CHROME || undefined;
const FPS = 30, W = 1440, H = 900, DSF = 1.25;
const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx > 0 ? process.argv[onlyIdx + 1].split(",") : null;
const LOOK = process.argv.includes("--look");

const browser = await chromium.launch({ executablePath: CHROME });
// one browser profile for every clip, as one visitor: the first clip builds the graph, the rest reuse it
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, locale: "en-IN", colorScheme: "dark" });
await context.addInitScript(() => {
  // Pip's notes start folded ("Explain this page"), as on a second visit, so the pages read cleanly
  try { if (!localStorage.getItem("stowaway.pip.v1")) localStorage.setItem("stowaway.pip.v1", JSON.stringify({ on: true, closed: [], seen: ["dashboard", "watch", "ask", "map", "species", "shortlist", "engine"] })); } catch { /* storage off */ }
  let now = 0, id = 0;
  const t0 = Date.now(), raf = new Map(), timers = new Map(), born = new WeakMap();
  let seed = 7;
  Math.random = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.requestAnimationFrame = (cb) => { raf.set(++id, cb); return id; };
  window.cancelAnimationFrame = (k) => { raf.delete(k); };
  window.setTimeout = (cb, ms = 0, ...a) => { timers.set(++id, { at: now + (Number(ms) || 0), cb, a }); return id; };
  window.setInterval = (cb, ms = 0, ...a) => { timers.set(++id, { at: now + (Number(ms) || 0), cb, a, every: Math.max(1, Number(ms) || 0) }); return id; };
  window.clearTimeout = window.clearInterval = (k) => { timers.delete(k); };
  performance.now = () => now;
  const Real = Date;
  window.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(t0 + now); } static now() { return t0 + now; } };
  window.__vstep = (ms) => {
    const end = now + ms;
    for (;;) {
      let pick = null, key = 0;
      for (const [k, t] of timers) if (t.at <= end && (!pick || t.at < pick.at)) { pick = t; key = k; }
      if (!pick) break;
      now = Math.max(now, pick.at);
      if (pick.every) pick.at += pick.every; else timers.delete(key);
      try { if (typeof pick.cb === "function") pick.cb(...pick.a); } catch (e) { console.error(e); }
    }
    now = end;
    const run = [...raf.values()]; raf.clear();
    for (const cb of run) { try { cb(now); } catch (e) { console.error(e); } }
    for (const a of document.getAnimations()) {
      if (!born.has(a)) born.set(a, now - ms);
      try { a.pause(); a.currentTime = now - born.get(a); } catch { /* an animation that ended this step */ }
    }
  };
});
const page = await context.newPage();
page.on("pageerror", (e) => console.error("page error:", e.message));

const step = async (n = 1) => { for (let i = 0; i < n; i++) { await page.evaluate((ms) => { window.__vstep(ms); }, 1000 / FPS); await page.waitForTimeout(6); } };
/** Let real time pass for the worker while the page's clock keeps pace, taking no frames. */
const pump = async (until, max = 240_000) => {
  const end = Date.now() + max;
  while (Date.now() < end) {
    await page.evaluate((ms) => { window.__vstep(ms); }, 50);
    await page.waitForTimeout(40);
    if (await until()) return true;
  }
  throw new Error("timed out waiting");
};
const visible = (sel) => () => page.locator(sel).first().isVisible().catch(() => false);
const ready = () => page.getByText("Graph ready", { exact: true }).first().isVisible().catch(() => false);
const go = async (url) => { await page.goto(SITE + url, { waitUntil: "domcontentloaded" }); await step(3); };

// --- the cursor, drawn into the page (headless Chrome has none) ---
const addCursor = () => page.evaluate(() => {
  if (document.getElementById("film-cursor")) return;
  const c = document.createElement("div");
  c.id = "film-cursor";
  c.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;width:24px;height:31px;transform-origin:3px 2px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55))";
  c.innerHTML = '<svg viewBox="0 0 26 34" width="24" height="31"><path d="M3 2 L3 26 L9.4 20.4 L13.6 31 L17.6 29.4 L13.4 19 L22 19 Z" fill="#F7F8F8" stroke="#010102" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  document.body.appendChild(c);
  window.__cursor = (x, y, press, show) => { c.style.opacity = show ? "1" : "0"; c.style.transform = `translate(${x - 3}px, ${y - 2}px) scale(${press ? 0.86 : 1})`; };
});

const clicks = {};
let clip = "", n = 0, cx = W * 0.62, cy = H * 0.7, showCursor = false;
const dir = (c) => path.join(root, "out/footage", c);
const shot = async (press = false, wait = 0) => {
  await page.evaluate(([x, y, p, s]) => { window.__cursor?.(x, y, p, s); }, [cx, cy, press, showCursor]);
  await page.mouse.move(cx, cy);
  if (wait) await page.waitForTimeout(wait);
  await step();
  await page.screenshot({ path: path.join(dir(clip), String(n++).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 92 });
};
const hold = async (k) => { for (let i = 0; i < k; i++) await shot(); };
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const glide = async (x, y, count) => {
  const x0 = cx, y0 = cy;
  for (let i = 1; i <= count; i++) { const e = ease(i / count); cx = x0 + (x - x0) * e; cy = y0 + (y - y0) * e - Math.sin(Math.PI * e) * 18; await shot(); }
  cx = x; cy = y;
};
const center = async (loc) => { const b = await loc.boundingBox(); if (!b) throw new Error("no box"); return [b.x + b.width / 2, b.y + b.height / 2]; };
const click = async (loc, frames = 18) => {
  const [x, y] = await center(loc);
  await glide(x, y, frames);
  await shot(true);
  (clicks[clip] ??= []).push(n - 1);   // the frame the press shows, so the film's click sound lands on it
  await page.mouse.click(x, y);
  await shot(true);
  await hold(3);
};
/** Scroll the page's own scroller (the first scrollable box in the page, else the window) by dy pixels. */
const scroll = async (_sel, dy, frames) => {
  const from = await page.evaluate(() => {
    const el = document.querySelector(".astryx-layout-content") ?? [...document.querySelectorAll("*")].find((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 20);
    if (el) el.setAttribute("data-film-scroll", "1");
    return el ? el.scrollTop : scrollY;
  });
  for (let i = 1; i <= frames; i++) {
    const y = from + dy * ease(i / frames);
    await page.evaluate((v) => { const el = document.querySelector("[data-film-scroll]"); if (el) el.scrollTop = v; else scrollTo(0, v); }, y);
    await shot();
  }
};
/** Frames taken `gap` ms of real time apart while the worker works, until `until` holds. */
const lapse = async (until, gap = 250, max = 400) => {
  for (let i = 0; i < max; i++) { await shot(false, gap); if (await until()) return; }
};

const clips = {
  // A first visit to the overview for India: the graph loads into the tab (sped up), the answer, then the map and the list.
  async overview() {
    await go("/dashboard");
    await addCursor();
    await hold(12);
    await lapse(ready, 220);
    // the film's camera moves over the page (src/scenes/Overview.tsx), so the page itself stays put
    await hold(150);
  },
  // Spain's insect list as of 2000, then Reveal: what really arrived in the ten years after.
  async reveal() {
    await go("/watch?place=80&year=2000&group=insects");
    await addCursor();
    await pump(() => page.getByText("Asian tiger mosquito").first().isVisible().catch(() => false));
    await pump(ready);
    await step(30);
    showCursor = true; cx = W * 0.55; cy = H * 0.62;
    await hold(18);
    await click(page.getByRole("button", { name: /^Reveal/ }).first(), 22);
    await hold(200);
    // down the list: the misses are marked too
    await glide(W * 0.36, H * 0.86, 24);
    await scroll(null, 560, 50);
    await hold(110);
  },
  // The Relate graph behind the list: the pattern the watch-list query matched, then one species' routes.
  async graphview() {
    await go("/watch?place=80&year=2000&group=insects&view=graph");
    await addCursor();
    await pump(visible(".gv-taxon"));
    await step(20);
    // the whole drawing in view, from the pattern line down to its caption
    await page.evaluate(() => { const el = document.querySelector(".astryx-layout-content"); if (el) el.scrollTop = 250; });
    await step(20);
    const [tx, ty] = await center(page.locator(".gv-taxon").first());
    showCursor = true; cx = tx - 260; cy = ty - 120;
    await hold(16);
    await click(page.locator(".gv-taxon").first(), 22);
    await hold(120);
  },
  // Ask, with the built-in planner: one of the suggested questions, its lookups, and one lookup's Cypher.
  async ask() {
    await go("/ask");
    await addCursor();
    await pump(ready);
    await step(20);
    showCursor = true; cx = W * 0.5; cy = H * 0.86;
    await hold(10);
    await click(page.getByRole("button", { name: /Why is the Asian tiger mosquito on Spain/ }).first(), 22);
    await lapse(visible(".astryx-chat-tool-calls"), 60, 200);
    await hold(40);
    // open one lookup: the Cypher it ran
    await click(page.locator(".astryx-chat-tool-calls [role=button]", { hasText: "run_cypher" }).first(), 20);
    await hold(130);
  },
  // Where your own Anthropic key goes: the Ask page's side panel. No key is typed for the film.
  async claude() {
    await go("/ask");
    await addCursor();
    await pump(ready);
    await step(20);
    showCursor = true; cx = W * 0.6; cy = H * 0.55;
    await hold(12);
    await click(page.getByRole("radio", { name: /Claude, your key/ }).or(page.getByRole("tab", { name: /Claude, your key/ })).or(page.getByText("Claude, your key")).first(), 24);
    await hold(40);
    const box = page.getByLabel(/Anthropic API key/).first();
    if (await box.isVisible().catch(() => false)) { const [x, y] = await center(box); await glide(x, y, 26); }
    await hold(120);
  },
  // The start page: the visitor's country answered at once.
  async landing() {
    await go("/");
    await addCursor();
    await pump(() => page.locator("section[aria-labelledby=quick-board] .species-list li").first().isVisible().catch(() => false));
    await step(40);
    await hold(200);
  },
};

for (const [name, fn] of Object.entries(clips)) {
  if (only && !only.includes(name)) continue;
  clip = name; n = 0; showCursor = false; clicks[name] = [];
  fs.rmSync(dir(name), { recursive: true, force: true }); fs.mkdirSync(dir(name), { recursive: true });
  if (LOOK) {
    const url = { overview: "/dashboard", reveal: "/watch?place=80&year=2000&group=insects", graphview: "/watch?place=80&year=2000&group=insects&view=graph", ask: "/ask", claude: "/ask", landing: "/" }[name];
    await go(url); await pump(ready).catch(() => {}); await step(30); await shot();
    continue;
  }
  const t0 = Date.now();
  await fn();
  // let the store finish saving before the next page opens it
  await pump(async () => false, 6000).catch(() => {});
  const out = path.join(root, "public/clips", `${name}.mp4`), part = path.join(root, "out", `${name}.part.mp4`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(dir(name), "%05d.jpg"), "-vf", "crop=trunc(iw/2)*2:trunc(ih/2)*2:0:0", "-c:v", "libx264", "-crf", "15", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", part]);
  fs.renameSync(part, out);
  console.log(`${name}.mp4: ${n} frames, ${(n / FPS).toFixed(2)} s, filmed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
await browser.close();
// the frame of every click, per clip: scripts/score.py puts a click sound on each
const cf = path.join(root, "src/data/clicks.json");
const prev = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, "utf8")) : {};
fs.writeFileSync(cf, JSON.stringify({ ...prev, ...clicks }, null, 1) + "\n");
