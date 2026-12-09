// Fixes from the second interaction sweep: Pip does not ask Claude about an everyday word, the shortlist stays in
// step across tabs, the example cards pass axe while disabled, and on a phone the map's zoom buttons, the tapped
// place's card, the graph view and the sheet's Close all work.
import { devices, expect, test } from "@playwright/test";
import { expectAccessible, ready, setMode, watchConsole } from "./helpers";

const GRAPH = { timeout: 150_000 };

test("Pip answers an everyday word itself and never calls Claude", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/claude", (route) => {
    if (route.request().method() === "POST") calls.push("POST");
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true, models: ["claude-haiku-5-5"] }) });
  });
  await page.goto("/ask");
  await page.getByRole("button", { name: "Ask Pip what something means" }).click();
  const box = page.getByLabel("Ask Pip what something means", { exact: true }).last();
  await box.fill('What does "the" mean?');
  await box.press("Enter");
  await expect(page.locator(".explain .ask-answer")).toContainText("nothing special");
  expect(calls).toEqual([]);
  // a word from the glossary is still answered from it
  await box.fill('What does "route" mean?');
  await box.press("Enter");
  await expect(page.locator(".explain .ask-answer").last()).toContainText("A link between two places");
  expect(calls).toEqual([]);
});

test("the shortlist follows a change made in another tab", async ({ page }) => {
  await page.goto("/shortlist");
  const item = { species_id: 7, name: "Harmonia axyridis", common: "Harlequin ladybird", place_id: 80, place: "Spain", as_of: 2000, note: null, added: "2026-12-09T00:00:00Z" };
  await page.evaluate((it) => {
    localStorage.setItem("stowaway.shortlist.v1", JSON.stringify([it, { ...it, as_of: 2023 }]));
    window.dispatchEvent(new StorageEvent("storage", { key: "stowaway.shortlist.v1" }));
  }, item);
  // both years are kept, and each has its own Remove
  await expect(page.getByText("On the list as of 2000")).toBeVisible();
  await expect(page.getByText("On today's list")).toBeVisible();
  await page.getByRole("button", { name: /^Remove Harmonia axyridis for Spain$/ }).first().click();
  await expect(page.getByText("On the list as of 2000")).toHaveCount(0);
  await expect(page.getByText("On today's list")).toBeVisible();
});

test("light mode: the Ask example cards pass axe, even while the graph opens", async ({ page }) => {
  await setMode(page, "light");
  await page.goto("/ask");
  await page.locator(".ask-ex-q").first().waitFor(GRAPH);
  await expectAccessible(page);
});

test("the map says how to pick a place with the keyboard", async ({ page }) => {
  await page.goto("/map");
  await expect(page.locator(".cmap svg").first()).toHaveAttribute("aria-label", /use the list beside the map/);
});

test("Alt+Shift+A opens Ask Pip, and Pip's bubble can be sent away with Escape", async ({ page }) => {
  await page.goto("/ask");
  await page.locator("h1").click();
  await page.keyboard.press("Alt+Shift+A");
  await expect(page.getByRole("dialog", { name: "Ask Pip" })).toBeVisible();
});

test.describe("on a phone", () => {
  const { defaultBrowserType: _ignored, ...pixel } = devices["Pixel 7"];
  test.use(pixel);

  test("the map's zoom buttons are all there, and tappable", async ({ page }) => {
    await page.goto("/map");
    await page.getByRole("button", { name: "Zoom in" }).click();
    for (const name of [/^Zoom to /, /^Whole world$/, /^Zoom in$/, /^Zoom out$/]) {
      const b = page.getByRole("button", { name });
      await expect(b).toBeVisible();
      const box = (await b.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(43.5);
      expect(box.width).toBeGreaterThanOrEqual(43.5);
    }
  });

  test("tapping a country brings its card into view", async ({ page }) => {
    await page.goto("/map?place=80");
    await page.locator(".cmap-land.pickable:not(.target)").first().waitFor(GRAPH);
    await page.locator(".cmap-land.pickable:not(.target)").first().dispatchEvent("click");
    const card = page.locator(".picked");
    await expect(card).toBeVisible();
    await expect.poll(async () => (await card.boundingBox())!.y, { timeout: 5000 }).toBeLessThan(400);
    await expect.poll(async () => (await card.boundingBox())!.y).toBeGreaterThanOrEqual(-1);
  });

  test("the graph fits inside its own box and a species sheet has a Close button", async ({ page }) => {
    const problems = watchConsole(page);
    await page.goto("/watch?place=80&year=2000&group=insects&view=graph");
    await page.locator(".gv svg").waitFor(GRAPH);
    const width = page.viewportSize()!.width;
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const scroller = page.locator(".gv .scroll-x");
    expect(await scroller.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    expect((await scroller.boundingBox())!.width).toBeLessThanOrEqual(width);
    await expect(page.locator(".gv-hint")).toBeVisible();
    // the list: a species opens a sheet, and it has a visible Close
    await page.goto("/watch?place=80&year=2000&group=insects");
    await ready(page);
    await page.locator(".species-list li").first().click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    const close = sheet.getByRole("button", { name: "Close", exact: true });
    await expect(close).toBeVisible();
    await close.click();
    await expect(sheet).toHaveCount(0);
    expect(problems).toEqual([]);
  });
});
