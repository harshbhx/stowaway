// Coming back is instant. A place, a page or a year seen before in a visit is drawn from memory; a page that has
// shown its answer never goes back to placeholders (a switch keeps the last answer on screen until the next one
// arrives); and a reload opens the graph the browser keeps without telling the first visit's story again.
import { expect, test, type Page } from "@playwright/test";
import { ready, watchConsole } from "./helpers";

type Watch = { __loading: string[]; __rows: number[] };

/** From now on, note every frame in which a visitor would see loading: placeholders or a loader, and the rows on screen. */
async function watchLoading(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as Watch;
    w.__loading = [];
    w.__rows = [];
    const look = () => {
      if (document.querySelector(".app-main .astryx-skeleton")) w.__loading.push("placeholder");
      if (document.querySelector(".loader-card, .load-steps, .page-wait")) w.__loading.push("loader");
      w.__rows.push(document.querySelectorAll(".mini-list li, .species-list li").length);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
const loadingSeen = (page: Page) => page.evaluate(() => [...new Set((window as unknown as Watch).__loading)]);
const fewestRows = (page: Page) => page.evaluate(() => Math.min(...(window as unknown as Watch).__rows));

async function pickPlace(page: Page, name: string) {
  await page.getByRole("button", { name: /^Your place/ }).click();
  await page.keyboard.type(name);
  await page.getByRole("option", { name: new RegExp(`^${name}`) }).click();
}

test("a place seen before comes back at once, and switching keeps the page on screen", async ({ page }) => {
  const problems = watchConsole(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("stowaway.place.v1")) localStorage.setItem("stowaway.place.v1", "80");
  });
  await page.goto("/dashboard");
  await expect(page.locator(".live-state.on")).toBeVisible({ timeout: 150_000 });
  await expect(page.locator("h1")).toHaveText("Spain");
  await expect(page.locator(".app-main .astryx-skeleton")).toHaveCount(0, { timeout: 150_000 });
  const spainTop = await page.locator(".mini-list li").first().textContent();

  // to Germany: Spain's answer stays on screen (marked busy) until Germany's arrives, never placeholders
  await watchLoading(page);
  await pickPlace(page, "Germany");
  await expect(page.locator("h1")).toHaveText("Germany", { timeout: 150_000 });
  await expect(page.locator(".app-page-frame[data-busy]")).toHaveCount(0, { timeout: 150_000 });
  await expect(page.locator(".live-state.on")).toBeVisible();
  expect(await loadingSeen(page)).toEqual([]);
  expect(await fewestRows(page)).toBeGreaterThan(0);

  // back to Spain: drawn from memory in the first frame, nothing busy, nothing loading
  await watchLoading(page);
  await pickPlace(page, "Spain");
  await expect(page.locator("h1")).toHaveText("Spain");
  await expect(page.locator(".mini-list li").first()).toHaveText(spainTop!);
  await page.waitForTimeout(400);
  expect(await page.locator(".app-page-frame[data-busy]").count()).toBe(0);
  expect(await loadingSeen(page)).toEqual([]);
  expect(await fewestRows(page)).toBeGreaterThan(0);

  // to the watch list, then back and forward with the browser's buttons: no reload, nothing loads again
  await page.getByRole("link", { name: "Watch list" }).click();
  await ready(page);
  await expect(page.locator(".app-page-frame[data-busy]")).toHaveCount(0, { timeout: 150_000 });
  const marker = await page.evaluate(() => ((window as unknown as { __same: number }).__same = Math.random()));
  await watchLoading(page);
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Spain");
  await expect(page.locator(".live-state.on")).toBeVisible();
  await page.goForward();
  await expect(page.locator("h1")).toHaveText("Expected in Spain");
  await expect(page.locator(".species-list li").first()).toBeVisible();
  await page.waitForTimeout(400);
  expect(await loadingSeen(page)).toEqual([]);
  // the same document all along: back and forward never reloaded the page
  expect(await page.evaluate(() => (window as unknown as { __same: number }).__same)).toBe(marker);
  expect(problems).toEqual([]);
});

test("a reload opens the kept graph quietly: no first-visit card, no progress", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  // from here on, every document notes whether it ever showed the first visit's story
  await page.addInitScript(() => {
    const w = window as unknown as { __story: string[] };
    w.__story = [];
    const look = () => {
      if (document.querySelector(".loader-card, .load-steps")) w.__story.push("first-visit card");
      if (document.querySelector(".engine [role=progressbar], .engine-pct")) w.__story.push("progress");
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => [...new Set((window as unknown as { __story: string[] }).__story)])).toEqual([]);
  await expect(page.locator(".engine")).toContainText("Graph ready");
});
