// The watch bulletin: rendered from the precomputed answers, accessible in both modes, one page when printed, and
// honest when the early signals can't be had. The feed is stubbed; nothing here reaches the site's worker.
import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, ready, setMode, watchConsole } from "./helpers";

const FEED = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><updated>2026-12-08T04:00:00Z</updated><title>STOWAWAY early signals: India</title>
<entry><title>Lantana (Lantana camara): GBIF record in India, 2 Mar 2026</title><link rel="related" href="https://www.gbif.org/occurrence/search?country=IN"/></entry></feed>`;

const shots = process.env.BULLETIN_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function open(page: Page, query = "place=118&year=2023&group=all", feed: "feed" | "down" = "down") {
  await page.route("**/feeds/*.xml", (r) => (feed === "feed" ? r.fulfill({ status: 200, contentType: "application/atom+xml", body: FEED }) : r.fulfill({ status: 404, contentType: "text/plain", body: "none" })));
  await page.goto(`/bulletin?${query}`);
  await page.getByRole("heading", { level: 1 }).filter({ hasText: "Watch bulletin: India" }).waitFor();
}

async function pagesWhenPrinted(page: Page, format: "A4" | "Letter") {
  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format, margin: { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" } });
  await page.emulateMedia({ media: "screen" });
  return (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
}

test("the bulletin lists ten species with their sources, the sources of the list, and the signals the feed holds", async ({ page }) => {
  const problems = watchConsole(page);
  await open(page, "place=118&year=2023&group=all", "feed");
  await expect(page).toHaveTitle(/Watch bulletin/);
  await expect(page.locator(".bl-table tbody tr")).toHaveCount(10);
  const first = page.locator(".bl-table tbody tr").first();
  await expect(first.locator("td").first()).toHaveText("1");
  await expect(first.locator("td").nth(3)).not.toBeEmpty();
  await expect(page.getByText("FirstRecords v4.0").first()).toBeVisible();
  await expect(page.getByText("Sealed list")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Where they would come from" })).toBeVisible();
  await expect(page.locator("section[aria-labelledby=b-from] li").first()).toBeVisible();
  await expect(page.getByText("Lantana (Lantana camara): GBIF record in India, 2 Mar 2026")).toBeVisible();
  await expect(page.getByText("a forecast, not a record", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "stowaway.byharsh.cv/s/118" })).toBeVisible();
  await expect(page.getByRole("link", { name: /\/docs\/limits$/ })).toBeVisible();
  // nothing of the app's frame
  await expect(page.locator(".side-pip-rail, [aria-label='Pip, the guide']")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("when the early signals can't be had it says so, and still prints", async ({ page }) => {
  await open(page);
  await expect(page.getByText("Not available offline")).toBeVisible();
  await expect(page.locator(".bl-table tbody tr")).toHaveCount(10);
});

test("a group and a past year keep their settings", async ({ page }) => {
  await page.route("**/feeds/*.xml", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto("/bulletin?place=118&year=2000&group=insects");
  await expect(page.getByText("Insects most likely to be recorded in India next, forecast with records up to 2000")).toBeVisible();
  await expect(page.locator(".bl-table tbody tr")).toHaveCount(10);
  await expect(page.locator(".bl-table tbody tr td:nth-child(3)")).toHaveText(Array(10).fill("Insect"));
  await expect(page.getByText("kept for today's list only")).toBeVisible();
});

for (const mode of ["dark", "light"] as const) {
  test(`accessible in ${mode} mode`, async ({ page }) => {
    await setMode(page, mode);
    await open(page, "place=118&year=2023&group=all", "feed");
    await expectAccessible(page);
    if (shots) await page.screenshot({ path: `${shots}/bulletin-screen-${mode}.png`, fullPage: true });
  });
}

test("printed: black on white, no controls, one page on A4 and on Letter", async ({ page }) => {
  await setMode(page, "dark");
  await open(page, "place=118&year=2023&group=all", "feed");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".bulletin-bar")).toBeHidden();
  const colours = await page.evaluate(() => {
    const b = getComputedStyle(document.querySelector("main.bulletin")!);
    const h = getComputedStyle(document.querySelector(".bl-table td")!);
    return { text: h.color, ground: getComputedStyle(document.querySelector(".bulletin-page")!).backgroundColor, fill: b.backgroundColor };
  });
  expect(colours.text).toBe("rgb(0, 0, 0)");
  expect(colours.ground).toBe("rgb(255, 255, 255)");
  if (shots) await page.screenshot({ path: `${shots}/bulletin-print-emulation.png`, fullPage: true });
  await page.emulateMedia({ media: "screen" });
  expect(await pagesWhenPrinted(page, "A4")).toBe(1);
  expect(await pagesWhenPrinted(page, "Letter")).toBe(1);
});

test("the Print bulletin button on the watch list opens the bulletin for that list", async ({ page }) => {
  await page.route("**/feeds/*.xml", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto("/watch?place=118&year=2023&group=insects");
  await ready(page, ".species-list li");
  const button = page.getByRole("link", { name: "Print bulletin" });
  await expect(button).toHaveAttribute("href", "/bulletin?place=118&year=2023&group=insects");
  await button.click();
  await expect(page).toHaveURL(/\/bulletin\?place=118&year=2023&group=insects/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Watch bulletin: India");
});

// screenshots for the write-up, only when BULLETIN_SHOTS names a folder
for (const mode of ["dark", "light"] as const) {
  test(`screenshots: Spain's insects, ${mode}`, async ({ page }) => {
    test.skip(!shots, "set BULLETIN_SHOTS to take screenshots");
    await setMode(page, mode);
    await page.route("**/feeds/*.xml", (r) => r.fulfill({ status: 200, contentType: "application/atom+xml", body: FEED.replace(/India/g, "Spain") }));
    await page.goto("/bulletin?place=80&year=2023&group=insects");
    await page.getByRole("heading", { level: 1 }).filter({ hasText: "Watch bulletin: Spain" }).waitFor();
    await expect(page.getByText("Lantana (Lantana camara): GBIF record in Spain")).toBeVisible();
    await page.screenshot({ path: `${shots}/bulletin-spain-insects-screen-${mode}.png`, fullPage: true });
    if (mode === "dark") {
      await page.emulateMedia({ media: "print" });
      await page.screenshot({ path: `${shots}/bulletin-spain-insects-print.png`, fullPage: true });
      await page.pdf({ path: `${shots}/bulletin-spain-insects-A4.pdf`, format: "A4", margin: { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" } });
    }
  });
}
