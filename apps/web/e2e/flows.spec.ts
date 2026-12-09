// The things a visitor actually does.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { expectAccessible, ready, watchConsole } from "./helpers";

test("reveal stamps what arrived and scores the list against both rules", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  await expect(page.locator(".species-list li").first()).toContainText("Aedes albopictus");
  await page.getByRole("button", { name: "Reveal 2001 to 2010" }).click();
  await expect(page.locator(".outcome.arrived").first()).toHaveText("Arrived 2004");
  await expect(page.locator(".tally")).toContainText("Route graph");
  await expect(page.locator(".tally")).toContainText("Size rule");
  await expect(page.locator(".outcome.notyet").first()).toHaveText("Not recorded by 2010");
  await page.waitForTimeout(2500);
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("a shared link opens the list already revealed", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects&reveal=1");
  await expect(page.locator(".outcome.arrived").first()).toHaveText("Arrived 2004", { timeout: 150_000 });
});

test("the query strip shows the Cypher that ran", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  await page.getByText("queries/watchlist.cypher").click();
  await expect(page.locator("pre").filter({ hasText: "MATCH (b:Region {id: $place})" }).first()).toBeVisible();
});

test("the watch list downloads as CSV with credits", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "CSV" }).click()]);
  expect(file.suggestedFilename()).toBe("stowaway-spain-2000-insects.csv");
  const text = readFileSync((await file.path())!, "utf8");
  expect(text).toContain("doi:10.5281/zenodo.18759840");
  expect(text.split("\n").filter((l) => /^\d+,/.test(l))).toHaveLength(20);
  expect(text).toMatch(/^1,Aedes albopictus,Asian tiger mosquito,Insects,/m);
});

test("today's list is checked against GBIF and sets present species aside", async ({ page }) => {
  await page.goto("/watch?place=67&year=2023&group=all");
  await ready(page);
  await expect(page.locator("h1")).toContainText("Germany");
  await expect(page.locator(".board-notes")).toContainText(/species that GBIF holds 10 or more records of in Germany, or that GRIIS Germany lists as introduced, are set aside/);
  await page.getByText(/^The \d+ set aside: already in Germany per GBIF or GRIIS$/).click();
  await expect(page.locator(".set-aside li").first()).toContainText(/GBIF: [\d,]+ records in Germany/);
  // a species GBIF holds a few records of stays on the list and says so; one it holds none of says that
  await expect(page.locator(".species-list li").first()).toContainText("GBIF holds 3 records here, fewer than the 10 that would set it aside.");
  await expect(page.locator(".species-list li").nth(1)).toContainText(/GBIF: none in Germany/);
});

test("species search finds a species by its common name", async ({ page }) => {
  await page.goto("/species");
  await ready(page);
  const box = page.getByRole("combobox", { name: "Species" });
  await box.fill("harlequin");
  await page.getByRole("option", { name: /Harmonia axyridis/ }).click();
  // the everyday name leads; the scientific name sits under it (or leads when there is no everyday name)
  await expect(page.locator(".sp-latin, .sp-title.sci").first()).toContainText("Harmonia axyridis");
  await expect(page).toHaveURL(/taxon=\d+/);
});

test("the engine console answers a read query and refuses a write", async ({ page }) => {
  await page.goto("/engine");
  await page.waitForSelector("[data-graph=ready] h2#queries", { timeout: 150_000 });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("table").last()).toContainText("species");
  await page.getByRole("textbox", { name: "Cypher query" }).fill("MATCH (n) DETACH DELETE n");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByText("The console runs read queries only")).toBeVisible();
});

test("the watch list draws as the Relate graph behind it", async ({ page }) => {
  await page.goto("/watch?place=80&year=2000&group=insects&view=graph");
  await page.waitForSelector(".gv-taxon", { timeout: 150_000 });
  await expect(page.locator(".gv-pattern")).toContainText("(:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE]->");
  await expect(page.locator(".gv-taxon").first()).toHaveAccessibleName(/Asian tiger mosquito #1/);
  await page.locator(".gv-taxon").first().click();
  await expect(page.locator(".gv-cap")).toContainText("Asian tiger mosquito scores");
  await expectAccessible(page);
});

test("the landing page answers for the visitor's country at once, then Relate confirms it", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-IN" });
  const page = await context.newPage();
  const problems = watchConsole(page);
  await page.goto("/");
  const board = page.locator("section[aria-labelledby=quick-board]");
  await expect(board.locator("h2")).toHaveText("Expected in India");
  await expect(board.locator(".species-list li")).toHaveCount(5, { timeout: 10_000 });
  // India's sealed list holds species the later GBIF fix sets aside; the board says so instead of "differs"
  await expect(board).toContainText("Matches the forecast sealed on", { timeout: 150_000 });
  await expect(board).not.toContainText("Differs from the forecast");
  await expect(board.getByRole("link", { name: /^Ask why .* is on the list$/ }).first()).toHaveAttribute("href", /\/ask\?q=Why%20is/);
  expect(problems).toEqual([]);
  await context.close();
});

test("the overview answers for the visitor's place, and the map explains a route", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-IN" });
  const page = await context.newPage();
  const problems = watchConsole(page);
  await page.goto("/dashboard");
  await expect(page.locator("h1")).toHaveText("India");
  await expect(page.locator(".mini-list li")).toHaveCount(10, { timeout: 10_000 });
  await expect(page.getByText("Live from Relate")).toBeVisible({ timeout: 150_000 });
  await expect(page.locator(".track-card")).toContainText(/\d+ of its \d+/, { timeout: 150_000 });
  await expect(page.locator(".summary")).toContainText("most likely to be recorded in India next");
  // every species on the list says, in words, where it would come from
  await expect(page.locator(".mini-why").first()).toContainText("Already in ");
  await page.getByRole("link", { name: "Map of routes" }).click();
  await expect(page.locator("h1")).toHaveText("Where could new species reach India from?");
  const first = page.locator(".route-list li").first();
  await first.click({ timeout: 150_000 });
  await expect(page.locator(".picked").getByRole("heading").first()).toContainText("From ");
  await expect(page.locator(".picked")).toContainText(/\d+ of \d+ .* were recorded in India by 2010/);
  await expectAccessible(page);
  expect(problems).toEqual([]);
  await context.close();
});

test("picking a place in the sidebar changes every page, and is remembered", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /^Your place/ }).click();
  await page.keyboard.type("Spain");
  await page.getByRole("option", { name: /^Spain/ }).click();
  await expect(page.locator("h1")).toHaveText("Spain");
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Spain");
  await page.getByRole("link", { name: "Watch list" }).click();
  await expect(page.locator("h1")).toHaveText("Expected in Spain", { timeout: 150_000 });
});

test("a species saved from the overview is on the shortlist", async ({ page }) => {
  await page.goto("/dashboard");
  await page.locator(".mini-list li").first().waitFor();
  await page.locator(".mini-list li").first().getByRole("button", { name: /^Save .* to your shortlist$/ }).click();
  await page.getByRole("link", { name: "Shortlist" }).click();
  await expect(page.locator(".short-list li")).toHaveCount(1);
  await expectAccessible(page);
});

test("Pip's notes close and come back, and Pip can be turned off", async ({ page }) => {
  await page.goto("/dashboard");
  const note = page.getByRole("complementary", { name: /What you're looking at/ });
  await expect(note).toBeVisible();
  await expect(note.locator(".pip")).toHaveCount(1);
  await page.getByRole("button", { name: "Hide this note" }).click();
  await expect(note).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("complementary", { name: /What you're looking at/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Explain this page" }).click();
  await expect(page.getByRole("complementary", { name: /What you're looking at/ })).toBeVisible();
  // turning Pip off keeps the words and removes the drawing everywhere
  await page.getByRole("switch", { name: "Pip, the guide" }).click();
  await expect(page.getByRole("complementary", { name: /What you're looking at/ })).toBeVisible();
  await expect(page.locator(".app-main .pip")).toHaveCount(0);
});

test("words a newcomer may not know explain themselves", async ({ page }) => {
  await page.goto("/map?place=80");
  await page.getByRole("button", { name: 'What "route" means' }).first().click();
  await expect(page.getByRole("tooltip")).toContainText("learned from past records");
});

test("Pip keeps still for people who ask for less motion", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  const eye = page.locator(".hero-pip .pip-eye").first();
  await expect(eye).toBeAttached();
  expect(await eye.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  await ctx.close();
});

test("a page's note opens by itself only the first time, so returning visitors reach the list first", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByRole("complementary", { name: "How to read this map" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("complementary", { name: "How to read this map" })).toHaveCount(0);
  await page.getByRole("button", { name: "Explain this page" }).click();
  await expect(page.getByRole("complementary", { name: "How to read this map" })).toBeVisible();
});

test("a species page leads with its everyday name and says what to do if you see it", async ({ page }) => {
  await page.goto("/species?taxon=6178&year=2000");
  await expect(page.locator(".sp-title")).not.toHaveText("", { timeout: 150_000 });
  await expect(page.getByRole("heading", { name: /^Think you've seen / })).toBeVisible();
  await expect(page.getByRole("link", { name: "IPPC country pages" }).first()).toHaveAttribute("href", "https://www.ippc.int/en/countries/");
});

test("leaving while the graph is being built or saved never breaks the next visit", async ({ browser }) => {
  // Leaving mid-build, or just after the build while the browser is still saving it, used to leave the
  // constraints behind without the finished marker; every later visit then failed with ConstraintAlreadyExists.
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/dashboard");
  await expect(page.getByRole("status").first()).toContainText("Loading species", { timeout: 120_000 });
  await page.goto("/dashboard");
  await expect(page.getByRole("status").first()).toContainText("Graph ready", { timeout: 120_000 });
  await page.goto("/map");
  await expect(page.getByRole("status").first()).toContainText("Graph ready", { timeout: 120_000 });
  await expect(page.getByRole("status").first()).not.toContainText("could not start");
  await expect(page.locator(".route-list li").first()).toBeVisible({ timeout: 60_000 });
  await context.close();
});
