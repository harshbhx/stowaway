// "Is this list right for your country? Tell us": under the watch list's list and the overview's top 10, a link to the
// public list-feedback form on GitHub with the place, year and group already filled in.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, ready, watchConsole } from "./helpers";

async function feedbackParams(page: Page) {
  const link = page.getByTestId("feedback-link").getByRole("link", { name: /Tell us/ });
  await expect(link).toBeVisible();
  await expect(page.getByTestId("feedback-link")).toContainText("Is this list right for your country?");
  const url = new URL((await link.getAttribute("href")) ?? "");
  expect(url.origin + url.pathname).toBe("https://github.com/harshbhx/stowaway/issues/new");
  expect(await link.getAttribute("target")).toBe("_blank");
  expect(await link.getAttribute("rel")).toContain("noopener");
  return url.searchParams;
}

test("the watch list's feedback link opens the form with the place, year and group filled in", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  const q = await feedbackParams(page);
  expect(q.get("template")).toBe("list-feedback.yml");
  expect(q.get("place")).toBe("Spain");
  expect(q.get("year")).toBe("2000");
  expect(q.get("group")).toBe("Insects");
  expect(q.get("title")).toBe("List feedback: Spain, 2000, Insects");
  expect(problems).toEqual([]);
});

test("every group and Today are spelled as the form's dropdown and field expect", async ({ page }) => {
  await page.goto("/watch?place=80&year=2023&group=all");
  await ready(page);
  const q = await feedbackParams(page);
  expect([q.get("place"), q.get("year"), q.get("group")]).toEqual(["Spain", "Today", "All species"]);
});

test("the overview's top 10 has the link, for today's list of all species", async ({ page }) => {
  test.setTimeout(300_000); // the first visit builds the graph in the tab, slow on a busy machine
  await page.goto("/dashboard");
  await ready(page, ".mini-list li");
  const place = (await page.locator("h1").innerText()).trim();
  const q = await feedbackParams(page);
  expect([q.get("template"), q.get("place"), q.get("year"), q.get("group")]).toEqual(["list-feedback.yml", place, "Today", "All species"]);
});

test("at 412 px the link fits, wraps and has no accessibility violations", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 900 });
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  const box = page.getByTestId("feedback-link");
  await box.scrollIntoViewIfNeeded();
  const b = await box.boundingBox();
  expect(b && b.x >= 0 && b.x + b.width <= 412).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expectAccessible(page);
});
