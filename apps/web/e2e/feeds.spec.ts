// The watch list offers the early-signals feed and the Darwin Core checklist, and the page advertises its feed.
import { expect, test } from "@playwright/test";
import { ready, watchConsole } from "./helpers";

test("watch list: Follow this list, the feed link in the head, and the Darwin Core checklist download", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/watch?place=80&year=2023&group=insects");
  await ready(page, ".species-list li");
  const follow = page.getByRole("link", { name: "Follow this list" });
  await expect(follow).toBeVisible();
  await expect(follow).toHaveAttribute("href", "/feeds/80.xml");
  await expect(page.locator('head link[rel="alternate"][type="application/atom+xml"]')).toHaveAttribute("href", /\/feeds\/80\.xml$/);
  const button = page.getByRole("button", { name: "Checklist (Darwin Core)" });
  await expect(button).toBeEnabled();
  const [file] = await Promise.all([page.waitForEvent("download"), button.click()]);
  expect(file.suggestedFilename()).toMatch(/darwin-core\.csv$/);
  const text = await (await import("node:fs/promises")).readFile((await file.path())!, "utf8");
  const [header, first] = text.split("\n");
  expect(header).toContain("taxonID,scientificName,vernacularName");
  expect(header).toContain("occurrenceStatus");
  expect(first).toContain(",absent,1,");
  expect(problems).toEqual([]);
});
