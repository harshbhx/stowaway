import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";

/** Fail on any console error or uncaught exception during a test. */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(String(e)));
  return problems;
}

export async function setMode(page: Page, mode: "dark" | "light") {
  await page.addInitScript((m) => {
    try {
      localStorage.setItem("stowaway-mode", m);
    } catch {
      /* storage blocked */
    }
  }, mode);
}

/** WCAG 2.0, 2.1 and 2.2 at levels A and AA, plus axe's best practices. Zero violations allowed. */
export async function expectAccessible(page: Page) {
  // let entrance animations (an answer fading in) finish, so contrast is measured on what stays on screen
  await page.evaluate(() =>
    Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))),
  );
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  const summary = r.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

/** The graph is loaded and the first watch-list rows are on screen. */
export async function ready(page: Page, selector = ".species-list li") {
  await page.waitForSelector(selector, { timeout: 150_000 });
}

/** On the map: pick the first route into the place, press "What if this route closed?" and wait for the two lists. */
export async function closeFirstRoute(page: Page) {
  await page.goto("/map?place=80&year=2000&group=insects");
  await ready(page, ".route-list li");
  await page.locator(".route-list li").first().click();
  await page.getByRole("button", { name: "What if this route closed?" }).click();
  const answer = page.getByRole("status").filter({ hasText: "rolled back" });
  await expect(answer).toContainText("the graph is unchanged");
  await expect(answer.getByRole("columnheader", { name: "Before" })).toBeVisible();
  await expect(answer.getByRole("columnheader", { name: "After" })).toBeVisible();
  return answer;
}
