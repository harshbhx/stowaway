// What search engines and browsers read from the built site: each page's canonical address, the app manifest,
// robots.txt and the sitemap.
import { expect, test } from "@playwright/test";
import { watchConsole } from "./helpers";

const canonical = (page: import("@playwright/test").Page) => page.locator('link[rel="canonical"]');

test("each page gives its own canonical address, and following a link updates it", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/scorecard");
  await expect(canonical(page)).toHaveAttribute("href", "https://stowaway.byharsh.cv/scorecard");
  await page.goto("/routes?place=80&year=2000");
  await expect(canonical(page)).toHaveAttribute("href", "https://stowaway.byharsh.cv/map");
  await page.goto("/no-such-page");
  await expect(page.locator("h1")).toBeVisible();
  await expect(canonical(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Go to the start" }).click();
  await expect(canonical(page)).toHaveAttribute("href", "https://stowaway.byharsh.cv/");
  expect(problems).toEqual([]);
});

test("the manifest, robots.txt and the sitemap are served", async ({ page, request }) => {
  await page.goto("/judges");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href");
  const manifest = await (await request.get(href!)).json();
  expect(manifest.start_url).toBe("/dashboard");
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok(), icon.src).toBe(true);

  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: https://stowaway.byharsh.cv/sitemap.xml");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("<loc>https://stowaway.byharsh.cv/scorecard</loc>");
  expect(sitemap).toContain("<loc>https://stowaway.byharsh.cv/docs/quickstart</loc>");
});
