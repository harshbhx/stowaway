// On a phone: nothing scrolls sideways, the menu opens, and the pages stay accessible.
import { expect, test } from "@playwright/test";
import { expectAccessible, ready } from "./helpers";

for (const path of ["/", "/dashboard", "/map", "/watch?place=80&year=2000&group=insects", "/scorecard", "/species", "/judges"]) {
  test(`no sideways scroll on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    // compare with the device's width, not innerWidth: a page that is too wide makes the phone zoom out,
    // and then innerWidth grows to match it
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scroll).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
}

test("the site menu opens and leads to the judges' page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "For judges" }).click();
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
