// A cold first visit shows real answers at once: the overview and the watch list draw Relate's answers, computed
// ahead of time with the same queries (public/precomputed/), within 2 s and before the tab's own graph is ready,
// said plainly; once the tab's graph is open it asks the same questions live and says it checked them.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, watchConsole } from "./helpers";

test("the overview and the watch list show real rows within 2 s of a cold load, before the graph is ready", async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "80"));
  await page.goto("/dashboard");
  // each row says where it would come from: the precomputed answer, not the sealed forecast (which has no routes)
  await expect(page.locator(".mini-list li .mini-why").first()).toBeVisible({ timeout: 2000 });
  await expect(page.locator(".page-source")).toContainText("Computed by Relate from the same queries");
  await expect(page.locator(".engine")).not.toContainText("Graph ready");

  await page.goto("/watch?place=80&year=2000&group=insects");
  await expect(page.locator(".species-list li").first()).toContainText("Aedes albopictus", { timeout: 2000 });
  await expect(page.locator(".engine")).not.toContainText("Graph ready");

  // the tab's own graph opens and checks the answer on screen
  await expect(page.locator(".page-source")).toContainText("Verified live in your tab", { timeout: 240_000 });
  await expect(page.locator(".species-list li").first()).toContainText("Aedes albopictus");
  // and the overview's answer, shown first, is checked too
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.locator(".live-state.on")).toBeVisible({ timeout: 120_000 });
  await expect(page.locator(".page-source")).toContainText("Verified live in your tab");
  expect(problems).toEqual([]);
});

/** The tab's graph never opens: Relate's engine and the graph's big files are held (the place list and the manifest,
 *  which the precomputed answers are checked against, still arrive). */
async function holdGraph(page: Page) {
  await page.route("**/*.wasm", () => undefined);
  await page.route(/\/graph\/(core|seen|genome|routes-\d+)\.json/, () => undefined);
}

test("Reveal answers at once on a cold load, before the tab's graph opens", async ({ page }) => {
  const problems = watchConsole(page);
  await holdGraph(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "80"));
  await page.goto("/watch?place=80&year=2000&group=insects");
  await expect(page.locator(".species-list li").first()).toContainText("Aedes albopictus", { timeout: 5000 });
  const reveal = page.getByRole("button", { name: "Reveal 2001 to 2010" });
  await expect(reveal).toBeEnabled();
  const t0 = Date.now();
  await reveal.click();
  await expect(page.locator(".species-list li").first().locator(".outcome.arrived")).toHaveText("Arrived 2004", { timeout: 2000 });
  const ms = Date.now() - t0;
  test.info().annotations.push({ type: "reveal-ms", description: String(ms) });
  // the tally against both rules, and the misses still on the list
  await expect(page.locator(".tally")).toContainText("Neighbour rule");
  await expect(page.locator(".tally")).toContainText("Size rule");
  await expect(page.locator(".outcome.notyet").first()).toHaveText("Not recorded by 2010");
  // said plainly: computed ahead of time, and the tab's graph is not open
  await expect(page.locator(".page-source")).toContainText("Computed by Relate from the same queries");
  await expect(page.locator(".engine")).not.toContainText("Graph ready");
  // the address keeps it, so a copied link opens the list revealed
  await expect(page).toHaveURL(/reveal=1/);
  expect(problems).toEqual([]);
});

test("the watch list shows each simple rule's list beside the route graph's, and Reveal marks each one's hits", async ({ page }) => {
  const problems = watchConsole(page);
  await holdGraph(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "80"));
  await page.goto("/watch?place=80&year=2000&group=insects");
  const rows = page.locator(".species-list li");
  await expect(rows.first()).toContainText("Aedes albopictus", { timeout: 5000 });
  // under the route graph, the species the neighbour rule's top 20 doesn't have are tagged, and the tag is explained
  await expect(rows.first()).toContainText("Only the routes");
  await expect(page.locator(".board-notes")).toContainText(/\d+ of these 20 are not in the neighbour rule's top 20/);
  await expect(page.getByRole("button", { name: "What “Only the routes” means" })).toBeVisible();
  const ranking = page.getByRole("radiogroup", { name: "Ranked by" });
  await expect(ranking.getByRole("radio", { name: "Route graph" })).toBeChecked();

  // the neighbour rule: species already in the most places of the same world region, no routes
  await ranking.getByRole("radio", { name: "Neighbour rule" }).click();
  await expect(page).toHaveURL(/rule=neighbour/);
  const rule = page.locator(".rule-list li");
  await expect(rule).toHaveCount(20);
  await expect(rule.first()).toContainText(/in \d+ places of the same region/);
  await expect(page.locator(".board-notes")).toContainText("The neighbour rule's top 20");
  await expect(page.locator(".board-notes")).toContainText("(Europe)");

  // the size rule: the most widespread species
  await ranking.getByRole("radio", { name: "Size rule" }).click();
  await expect(rule.first()).toContainText(/in \d+ places(?! of)/);
  await expect(page.locator(".board-notes")).toContainText("The size rule's top 20");

  // after Reveal each view marks its own hits: the size rule's list, then the route graph's
  await page.getByRole("button", { name: "Reveal 2001 to 2010" }).click();
  await expect(rule.locator(".outcome.arrived").first()).toBeVisible({ timeout: 2000 });
  const sizeHits = await rule.locator(".outcome.arrived").count();
  await expect(page.getByRole("progressbar", { name: `Size rule: ${sizeHits} of 20` })).toBeVisible();
  await ranking.getByRole("radio", { name: "Route graph" }).click();
  await expect(page).toHaveURL(/reveal=1/);
  await expect(rows.first().locator(".outcome.arrived")).toHaveText("Arrived 2004");
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("today's list says when GBIF holds a few records of a species here, too few to set it aside", async ({ page }) => {
  const problems = watchConsole(page);
  await holdGraph(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "80"));
  await page.goto("/watch?place=80&year=2023&group=all");
  const rows = page.locator(".species-list li");
  await expect(rows.first()).toBeVisible({ timeout: 5000 });
  await expect(page.locator(".board-notes")).toContainText("A species it holds 1 to 9 records of stays on the list, and its row says so.");
  // the western corn rootworm: one GBIF record in Spain, so it stays on the list and says so, not "none"
  const row = rows.filter({ hasText: "Diabrotica virgifera virgifera" });
  await expect(row).toContainText("GBIF holds 1 record here, fewer than the 10 that would set it aside.");
  await expect(row).not.toContainText("GBIF: none in Spain");
  // a species GBIF holds no records of still says so
  await expect(rows.filter({ hasText: "GBIF: none in Spain" }).first()).toBeVisible();
  // and its panel says it too
  await row.click();
  await expect(page.locator('[aria-label^="Details for"] .gbif-few')).toHaveText("GBIF holds 1 record here, fewer than the 10 that would set it aside.");
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("the map's \"Your list\" shows where Germany's list comes from before the tab's graph opens", async ({ page }) => {
  const problems = watchConsole(page);
  await holdGraph(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "67"));
  await page.goto("/map?place=67");
  const rows = page.locator(".route-list li");
  // each source place with the listed species it holds, not single routes ("13 of 701 moved")
  await expect(rows.first()).toContainText(/holds \d+ listed species/, { timeout: 5000 });
  await expect(rows.first()).toContainText("Serbia");
  await expect(page.getByText(/^Single routes:/)).toHaveCount(0);
  await expect(page.locator(".page-source")).toContainText("Computed by Relate from the same queries");
  await expect(page.locator(".engine")).not.toContainText("Graph ready");
  expect(problems).toEqual([]);
});

test("the overview names the places most of Spain's list would come from, before the tab's graph opens", async ({ page }) => {
  const problems = watchConsole(page);
  await holdGraph(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "80"));
  await page.goto("/dashboard");
  // the places supplying the largest part of today's list (list_sources.cypher), not the strongest single routes
  const facts = page.locator(".hero-facts");
  await expect(facts).toContainText("Most of the list would come by routes from the United Arab Emirates, Slovenia and Switzerland.", { timeout: 5000 });
  await expect(facts).not.toContainText("Belarus");
  await expect(page.getByRole("img", { name: /^Map of the routes into Spain\. Most of the list would come from the United Arab Emirates, Slovenia, Switzerland\./ })).toBeVisible();
  await expect(page.locator(".engine")).not.toContainText("Graph ready");
  expect(problems).toEqual([]);
});

test("the map's \"Your list\" shown from the precomputed answers is checked live once the tab's graph opens", async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "67"));
  await page.goto("/map?place=67");
  const first = page.locator(".route-list li").first();
  await expect(first).toContainText(/holds \d+ listed species/, { timeout: 5000 });
  const shown = await first.innerText();
  await expect(page.locator(".page-source")).toContainText("Verified live in your tab", { timeout: 240_000 });
  expect(await first.innerText()).toBe(shown);
  expect(problems).toEqual([]);
});

test("a revealed list shown from the precomputed answers is checked live once the tab's graph opens", async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchConsole(page);
  await page.addInitScript(() => localStorage.setItem("stowaway.place.v1", "80"));
  await page.goto("/watch?place=80&year=2000&group=insects&reveal=1");
  await expect(page.locator(".species-list li").first().locator(".outcome.arrived")).toHaveText("Arrived 2004", { timeout: 5000 });
  await expect(page.locator(".engine")).not.toContainText("Graph ready");
  const tally = await page.locator(".tally").innerText();
  // the list, the rules' lists and Reveal are asked again live, and found the same
  await expect(page.locator(".page-source")).toContainText("Verified live in your tab", { timeout: 240_000 });
  await expect(page.locator(".species-list li").first().locator(".outcome.arrived")).toHaveText("Arrived 2004");
  expect(await page.locator(".tally").innerText()).toBe(tally);
  expect(problems).toEqual([]);
});

test("the start page draws at once from answers made ahead of time, and opens the graph only after it has painted", async ({ page }) => {
  const problems = watchConsole(page);
  await page.addInitScript(() => {
    localStorage.setItem("stowaway.place.v1", "80");
    const w = window as unknown as { __waits: string[]; __workerAt?: number; Worker: typeof Worker };
    w.__waits = [];
    // when the tab starts its graph: the worker is made
    const W = w.Worker;
    w.Worker = class extends W {
      constructor(url: string | URL, opts?: WorkerOptions) {
        w.__workerAt ??= performance.now();
        super(url, opts);
      }
    };
    // every frame of the first screen: no placeholder, no progress, no word of a graph being built
    const look = () => {
      const hero = document.querySelector(".lhero");
      if (hero?.querySelector(".astryx-skeleton, [role=progressbar], .pending")) w.__waits.push("placeholder");
      if (/Building the graph|Downloading|Loading the graph|Opening the graph/.test(hero?.textContent ?? "")) w.__waits.push("graph");
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.goto("/");
  await expect(page.locator("#hero-title")).toBeVisible();
  // the story below it is Relate's answer computed ahead of time, drawn before the tab's graph is open
  await expect(page.locator(".case-list li").first()).toContainText("Asian tiger mosquito", { timeout: 10_000 });
  await expect(page.locator(".case-foot")).toContainText("Computed by Relate");
  // the graph starts behind the page, after its first paint
  await page.waitForFunction(() => (window as unknown as { __workerAt?: number }).__workerAt != null, null, { timeout: 15_000 });
  const t = await page.evaluate(() => ({ worker: (window as unknown as { __workerAt: number }).__workerAt, fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0 }));
  expect(t.worker).toBeGreaterThan(t.fcp);
  expect(await page.evaluate(() => [...new Set((window as unknown as { __waits: string[] }).__waits)])).toEqual([]);
  expect(problems).toEqual([]);
});
