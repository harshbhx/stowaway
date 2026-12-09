// A cold first visit shows real answers at once: the overview and the watch list draw Relate's answers, computed
// ahead of time with the same queries (public/precomputed/), within 2 s and before the tab's own graph is ready,
// said plainly; once the tab's graph is open it asks the same questions live and says it checked them.
import { expect, test } from "@playwright/test";
import { watchConsole } from "./helpers";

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
