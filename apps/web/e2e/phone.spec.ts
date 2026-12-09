// On a phone: nothing scrolls sideways, the menu opens, and the pages stay accessible.
import { expect, test } from "@playwright/test";
import { closeFirstRoute, expectAccessible, ready } from "./helpers";

// each page with something that shows only once its content is in, so the check sees the full page
const PAGES: [string, string][] = [
  ["/", ".hero-pip"],
  ["/dashboard", ".track-card"],
  ["/map", ".route-list li"],
  ["/watch?place=80&year=2000&group=insects", ".species-list li"],
  ["/watch", ".species-list li"],
  ["/ask", ".ask-scope"],
  ["/trail", "text=Nothing kept yet"],
  ["/scorecard", ".verdict"],
  ["/species", ".sp-title"],
  ["/judges", ".crit"],
];

for (const [path, content] of PAGES) {
  test(`no sideways scroll on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForSelector(content, { timeout: 150_000 });
    await page.waitForTimeout(1000);
    // compare with the device's width, not innerWidth: a page that is too wide makes the phone zoom out,
    // and then innerWidth grows to match it
    const width = page.viewportSize()!.width;
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scroll).toBeLessThanOrEqual(width);
    // and nothing wider than the screen inside the app frame, which scrolls on its own: a column too wide
    // for a phone makes that frame slide sideways without the page itself scrolling. Tables and code
    // blocks scroll sideways on purpose, inside their own boxes.
    const cut = await page.evaluate((vw) => {
      const frame = document.getElementById("astryx-app-shell-main");
      const sideways = frame && frame.scrollWidth > frame.clientWidth + 1 ? [`the app frame is ${frame.scrollWidth}px wide`] : [];
      const own = "pre, .scroll-x, .astryx-table-scroll-wrapper, .astryx-tooltip, .visually-hidden, [aria-hidden='true']";
      const wide = [...document.querySelectorAll("body *")]
        .filter((el) => el.getBoundingClientRect().right > vw + 1 && !el.closest(own) && !el.parentElement?.closest(own))
        .slice(0, 3)
        .map((el) => `${el.tagName.toLowerCase()}: ${(el.textContent ?? "").trim().slice(0, 60)}`);
      return [...sideways, ...wide];
    }, width);
    expect(cut).toEqual([]);
  });
}

test("the site menu opens and leads to the judges' page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("navigation", { name: "Site menu" }).getByRole("link", { name: "For judges" }).click();
  await expect(page).toHaveURL(/\/judges/);
  await page.waitForSelector(".crit");
  await expectAccessible(page);
});

test("the app's menu opens and leads to the map", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  await page.getByRole("button", { name: /menu|navigation/i }).first().click();
  await page.getByRole("link", { name: "Map of routes" }).first().click();
  await expect(page).toHaveURL(/\/map/);
  await page.waitForSelector(".route-list li", { timeout: 150_000 });
  await expectAccessible(page);
});

test("the close-route what-if fits at 412 px and is accessible", async ({ page }) => {
  await closeFirstRoute(page);
  const width = page.viewportSize()!.width;
  expect(width).toBe(412);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.waitForTimeout(1200);
  await expectAccessible(page);
});
