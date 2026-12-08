// Retake the screenshots used in the README and docs from the production build.
//   pnpm --filter @stowaway/web build && pnpm --filter @stowaway/web screenshots
// Set CHROME=/path/to/chrome to use an installed browser.
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const out = fileURLToPath(new URL("../../../docs/media/", import.meta.url));
const base = "http://127.0.0.1:4174";
// vite through node itself, not pnpm: spawning "pnpm" fails on Windows, where it is a .cmd file
const vite = fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url));
const server = spawn(process.execPath, [vite, "preview", "--port", "4174", "--strictPort", "--host", "127.0.0.1", "--bypass-lock"], { stdio: "ignore" });
// wait for the server to answer (it can take several seconds on a busy machine)
for (let i = 0; i < 60; i++) {
  if (await fetch(base).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ["--no-sandbox"] } : {});
try {
  // Pip greets once per page per visit; the shots are of the pages, so it stays quiet (it gets its own shot)
  const quiet = () => {
    try {
      const pages = ["/dashboard", "/map", "/watch", "/species", "/ask", "/shortlist", "/trail", "/scorecard", "/engine", "/judges"];
      sessionStorage.setItem("stowaway.pip.said", JSON.stringify(pages.flatMap((p) => [`hello:${p}`, `tip:${p}`])));
    } catch {
      /* storage blocked */
    }
  };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "en-IN" });
  await ctx.addInitScript(quiet);
  const page = await ctx.newPage();
  const shot = (name, opts = {}) => page.screenshot({ path: `${out}${name}.png`, ...opts });
  const open = async (path, ready) => {
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForSelector(ready, { timeout: 240_000, state: "attached" });
    await page.waitForTimeout(1800);
  };

  await open("/", ".hero-pip");
  await page.waitForSelector(".live-state.on, .live-tag.on, .quick-foot", { timeout: 240_000 });
  await page.waitForTimeout(3000);
  await shot("landing");

  await open("/dashboard", ".mini-list li");
  await page.waitForSelector(".live-state.on", { timeout: 240_000 });
  await page.waitForSelector(".track-card .per100", { timeout: 240_000 });
  await page.waitForTimeout(2500);
  await shot("dashboard");

  await open("/map", ".route-list li");
  await page.locator(".route-list li").first().click();
  await page.waitForTimeout(1800);
  await shot("map");

  await open("/judges", ".crit");
  await shot("judges");
  await page.locator("#story-title").evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.mouse.wheel(0, -72);
  await page.getByText("Loading the graph into this tab").waitFor({ state: "detached", timeout: 240_000 });
  await page.waitForTimeout(1800);
  await shot("story");

  await open("/watch?place=80&year=2000&group=insects", ".species-list li");
  await shot("watch");
  await page.getByRole("button", { name: "Reveal 2001 to 2010" }).click();
  await page.waitForSelector(".tally");
  await page.waitForTimeout(2600);
  await shot("watch-reveal");

  await open("/watch?place=80&year=2000&group=insects&view=graph", ".gv svg");
  await page.waitForTimeout(1500);
  await shot("graph");

  await open("/watch?place=67&year=2023&group=all", ".species-list li");
  await shot("today-gbif");

  await open("/ask", "text=Graph ready");
  await page.getByRole("textbox", { name: "Your question" }).fill("Why is the Asian tiger mosquito on Spain's insect list in 2000?");
  await page.getByRole("button", { name: "Send" }).click();
  await page.waitForSelector(".ask-answer", { timeout: 120_000 });
  await page.waitForTimeout(1500);
  await page.locator(".ask-log").first().evaluate((el) => el.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(600);
  await shot("ask");

  // the same answer's trail, read back from the graph, with one lookup pointed at
  const kept = page.locator(".ask-trail");
  await kept.waitFor({ timeout: 120_000 });
  await kept.getByRole("button").first().click();
  await page.waitForTimeout(2200);
  await kept.getByRole("button", { name: /^Lookup 3,/ }).hover();
  await page.waitForTimeout(600);
  await kept.screenshot({ path: `${out}trail.png` });
  await page.mouse.move(0, 0);

  // Ask Pip: the side drawer, explaining a word the map leans on
  await open("/map", "text=Graph ready");
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Ask Pip what something means" }).click();
  await page.getByRole("button", { name: "What is a route?" }).click();
  await page.waitForTimeout(1200);
  await shot("ask-pip");
  await page.keyboard.press("Escape");

  await open("/species?taxon=6178&year=2000", ".species-list li");
  await page.getByRole("button", { name: "Reveal 2001 to 2010" }).click();
  await page.waitForTimeout(2600);
  await shot("species");


  await open("/scorecard", ".verdict");
  await shot("scorecard");
  await page.locator("#stress").scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await shot("stress-tests");

  await open("/engine", "h2#queries");
  await page.getByRole("button", { name: "Run it" }).first().click();
  await page.waitForTimeout(2500);
  await page.locator("h2#queries").scrollIntoViewIfNeeded();
  await shot("engine");

  await page.goto(base + "/docs/guide", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await shot("docs");

  // light mode and a phone
  await open("/watch?place=80&year=2000&group=insects", ".species-list li");
  await page.getByRole("button", { name: "Switch to light mode" }).first().click();
  await page.waitForTimeout(800);
  await shot("watch-light");
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, locale: "en-IN" });
  await phone.addInitScript(quiet);
  const p2 = await phone.newPage();
  await p2.goto(base + "/dashboard", { waitUntil: "networkidle" });
  await p2.waitForSelector(".mini-list li", { timeout: 240_000 });
  await p2.waitForSelector(".live-state.on", { timeout: 240_000 });
  await p2.waitForTimeout(1500);
  await p2.screenshot({ path: `${out}phone.png` });
  console.log("screenshots written to docs/media/");
} finally {
  await browser.close();
  server.kill();
}
