// On a phone: nothing scrolls sideways, the menu opens, and the pages stay accessible.
import { expect, test } from "@playwright/test";
import { expectAccessible, ready } from "./helpers";

for (const path of ["/", "/watch?place=80&year=2000&group=insects", "/scorecard", "/species"]) {
  test(`no sideways scroll on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1500);
    const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    expect(scroll).toBeLessThanOrEqual(width);
  });
}

test("the menu opens and leads to the scorecard", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  await page.getByRole("button", { name: /menu|navigation/i }).first().click();
  await page.getByRole("dialog", { name: "Navigation" }).getByRole("link", { name: "Scorecard" }).click();
  await expect(page).toHaveURL(/\/scorecard/);
  await page.waitForSelector(".verdict");
  await expectAccessible(page);
});
