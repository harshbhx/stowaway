// Records the three README / Devpost GIFs from the live site, with Playwright, then builds them
// with brand/tools/frames_to_gif.py (Pillow).
//   node brand/tools/record_gifs.mjs            (all)
//   node brand/tools/record_gifs.mjs reveal     (only some: story reveal agent)
// Frames go to a temp folder; GIFs to docs/media/gif/. Set SITE to record another origin, KEEP=1 to
// keep the frames, and PLAYWRIGHT_FROM to the path of a package.json that has @playwright/test.
// The visits send Global Privacy Control, so the site's anonymous list counter skips them.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const pwFrom = process.env.PLAYWRIGHT_FROM
  || 'C:/Users/Harshu/Code/hackathons/2026/12-reltaeee/stowaway/apps/web/package.json';
const { chromium } = createRequire(pwFrom)('@playwright/test');
const SITE = (process.env.SITE || 'https://stowaway.byharsh.cv').replace(/\/$/, '');
const OUT = path.join(root, 'docs', 'media', 'gif');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));

async function frameRecorder(page, dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const stamps = [];
  let n = 0;
  cdp.on('Page.screencastFrame', (f) => {
    // page.screenshot takes 300 ms or more per frame here; the screencast delivers what the
    // compositor draws, about 25 frames a second while something moves
    fs.writeFileSync(path.join(dir, `f${String(n).padStart(4, '0')}.jpg`), Buffer.from(f.data, 'base64'));
    stamps.push(Math.round(f.metadata.timestamp * 1000));
    n++;
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  /** Record for `ms`, calling tick(progress 0..1) every few ms (for scrolling and clicking). */
  return async function capture(ms, tick) {
    const first = stamps.length;
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1280, maxHeight: 800, everyNthFrame: 1 });
    const start = Date.now();
    const marks = {};
    const mark = (k) => { marks[k] = stamps.length ? stamps[stamps.length - 1] : 0; };
    while (Date.now() - start < ms) {
      if (tick && (await tick((Date.now() - start) / ms, mark)) === true) break;
      await sleep(8);
    }
    const wall = Date.now() - start;
    await cdp.send('Page.stopScreencast');
    await sleep(200);
    fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ stamps, wall, first, marks }));
  };
}

/** Scroll along keyframes [[seconds, y], ...] (eased between them). */
const scrollPath = (keys) => (page) => async (local) => {
  let y = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (local <= keys[i][0]) {
      const [t0, y0] = keys[i - 1], [t1, y1] = keys[i];
      y = y0 + (y1 - y0) * ease((local - t0) / (t1 - t0));
      break;
    }
    y = keys[i][1];
  }
  await page.evaluate((v) => window.scrollTo(0, v), Math.round(y));
};

const scenarios = {
  // The start page's story: from the fold, through the pinned Spain 2000 board.
  async story(page, rec) {
    await page.goto(`${SITE}/`);
    await page.waitForSelector('.case-year', { timeout: 120000 });
    await page.waitForFunction(() => document.querySelectorAll('.case .case-bar, .case li, .case tr').length > 3, null, { timeout: 120000 }).catch(() => {});
    await sleep(2500);
    const top = await page.evaluate(() => document.querySelector('.lstory-text').getBoundingClientRect().top + scrollY);
    const keys = [[0, 0], [0.5, 0], [2.0, top - 380], [2.7, top - 380]];
    // then follow each passage as it crosses the middle band
    const texts = await page.evaluate(() => [...document.querySelectorAll('.lstory-text')].map((e) => e.getBoundingClientRect().top + scrollY));
    let tt = 2.7;
    for (let i = 1; i < texts.length; i++) {
      tt += 1.3; keys.push([tt, texts[i] - 380]); tt += i === 2 ? 1.2 : 0.5; keys.push([tt, texts[i] - 380]);
    }
    const total = tt;
    const step = scrollPath(keys)(page);
    await rec(total * 1000, (p) => step(p * total));
  },

  // Spain, as of 2000, Insects: press Reveal.
  async reveal(page, rec) {
    await page.goto(`${SITE}/watch?place=80&year=2000&group=insects`);
    await page.getByRole('button', { name: /^Reveal 2001/ }).waitFor({ timeout: 120000 });
    await page.waitForFunction(() => !document.querySelector('.ranking'), null, { timeout: 120000 });
    await sleep(1200);
    // warm the reveal queries up (the first run in a tab is slow), then come back to 2000
    const reveal = page.getByRole('button', { name: /^Reveal 2001/ });
    await reveal.click();
    await page.getByRole('button', { name: 'Revealed' }).waitFor({ timeout: 120000 });
    const settled = () => page.waitForFunction(() => !/Loading the \d+ routes/.test(document.body.innerText), null, { timeout: 120000 });
    await page.getByText('2010', { exact: true }).first().click();
    await sleep(800); await settled();
    await page.getByText('2000', { exact: true }).first().click();
    await sleep(800); await settled();
    await reveal.waitFor({ timeout: 60000 });
    await page.waitForFunction(() => !document.querySelector('.ranking'), null, { timeout: 60000 });
    // put away the one-time "How to read a watch list" hint so the rows and the tally fit the frame
    if (await page.getByText('How to read a watch list').count()) await page.mouse.click(814, 264);
    await sleep(1200);
    // Press Reveal. The tally and marks are computed in the tab and take a few seconds; the builder cuts
    // most of that wait (marks 'click' and 'done'), then the list scrolls to show the arrived marks.
    let phase = 0, t1 = 0, scrolled = 0;
    await rec(40000, async (_p, mark) => {
      if (phase === 0) { phase = 1; await sleep(1500); mark('click'); await page.getByRole('button', { name: /^Reveal 2001/ }).click(); }
      else if (phase === 1) {
        if (await page.getByRole('button', { name: 'Revealed' }).count()) { phase = 2; t1 = Date.now(); mark('done'); }
      } else {
        const k = Math.min(1, (Date.now() - t1 - 1200) / 2200);
        if (k > 0) {
          await page.mouse.move(300, 560);
          const want = Math.round(330 * ease(k));
          if (want > scrolled) { await page.mouse.wheel(0, want - scrolled); scrolled = want; }
        }
        if (Date.now() - t1 > 4000) return true;
      }
    });
  },

  // The Ask page answers one question with the built-in planner (no key, no model; the site opens on
  // Claude when it has a key, so the planner is picked in the model menu). The graph builds first, so the
  // recording starts once it is ready and the menu is set (mark 'ready'; the builder drops what came before).
  async agent(page, rec) {
    const q = "Why is the Asian tiger mosquito on Spain's list in 2000?";
    await page.goto(`${SITE}/ask`);
    let phase = 0, t1 = 0;
    await rec(240000, async (_p, mark) => {
      if (phase === 0) {
        if (!(await page.getByText('Graph ready').count())) return;
        phase = 1;
        await sleep(1000);
        // load Spain's 2000 routes first (the first use is slow), by opening that list inside the app
        await page.evaluate(() => { history.pushState({}, '', '/watch?place=80&year=2000&group=insects'); dispatchEvent(new PopStateEvent('popstate')); });
        await page.getByRole('button', { name: /^Reveal 2001/ }).waitFor({ timeout: 120000 });
        await page.waitForFunction(() => !/Loading the \d+ routes/.test(document.body.innerText) && !document.querySelector('.ranking'), null, { timeout: 120000 });
        await sleep(500);
        await page.getByRole('link', { name: 'Ask the agent' }).first().click();
        await page.getByRole('textbox').first().waitFor();
        await sleep(800);
        await page.mouse.click(365, 732); // the model menu in the question box
        await page.getByRole('option', { name: /Built-in planner/ }).click();
        await sleep(400);
        if (await page.getByText('What the agent knows').count()) await page.mouse.click(814, 185);
        await page.getByRole('textbox').first().click();
        await sleep(500);
        mark('ready');
        await sleep(900);
        await page.getByRole('textbox').first().fill(q);
        await sleep(500);
        await page.keyboard.press('Enter');
        t1 = Date.now();
      } else if (Date.now() - t1 > 9000) return true;
    });
  },
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenarios);
const browser = await chromium.launch();
fs.mkdirSync(OUT, { recursive: true });
for (const name of wanted) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true }));
  const page = await ctx.newPage();
  const dir = path.join(process.env.FRAMES_DIR || os.tmpdir(), `stowaway-gif-${name}`);
  const rec = await frameRecorder(page, dir);
  await scenarios[name](page, rec);
  await ctx.close();
  const py = spawnSync('python', [path.join(here, 'frames_to_gif.py'), dir, path.join(OUT, `${name}.gif`)], { stdio: 'inherit' });
  if (py.status !== 0) process.exitCode = 1;
  if (!process.env.KEEP) fs.rmSync(dir, { recursive: true, force: true });
}
await browser.close();
