// Shared links: a place's link previews that place's own list (its own card and words, for crawlers
// that run no script) and opens the list for a person.
import { expect, test } from "@playwright/test";
import { ready, watchConsole } from "./helpers";

test("a shared link previews its place's list, then opens it", async ({ page, request }) => {
  const res = await request.get("/s/80/");
  expect(res.ok()).toBe(true);
  const html = await res.text();
  expect(html).toContain('<meta property="og:image" content="https://stowaway.byharsh.cv/og/place-80.png">');
  expect(html).toContain("<title>Expected in Spain next: STOWAWAY</title>");
  expect((await request.get("/og/place-80.png")).headers()["content-type"]).toContain("image/png");

  const problems = watchConsole(page);
  await page.goto("/s/80");
  await expect(page).toHaveURL(/\/watch\?place=80&year=2023&group=all$/);
  await ready(page);
  await expect(page.locator(".species-list li").first()).toBeVisible();
  expect(problems).toEqual([]);
});

test("the overview's Copy link copies the link that previews the place's list", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-IN", permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  await page.goto("/dashboard");
  await ready(page, ".mini-list li");
  await page.getByRole("button", { name: "Copy link" }).first().click();
  await expect(page.getByText(/Link copied/).first()).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^http:\/\/127\.0\.0\.1:4173\/s\/\d+$/);
  await context.close();
});
