// The Plan view: Relate's own plan for a query, profiled in the tab. "Plan" on a query strip opens the engine room's
// console with the query and the Plan tab selected; the view names the index each operator reads, its rows, db hits
// and time, in one line of summary; an operator opens from the keyboard; axe passes in dark and light.
import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { expectAccessible, ready, watchConsole } from "./helpers";

const SLOW = { timeout: 150_000 };
// screenshots land in test-results/ unless PLAN_SHOTS names another folder
const SHOTS = process.env.PLAN_SHOTS ?? "test-results/plan-shots";
const QUERY = "MATCH (b:Region {id: 80})<-[r:RECORDED_IN]-(t:Taxon)\nWHERE r.year <= 2000\nRETURN count(t) AS species";

test("a Plan link on a query strip opens the console on the Plan view", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/watch?place=80&year=2000&group=insects");
  await ready(page);
  const strip = page.locator(".qstrip").first();
  const link = strip.getByRole("link", { name: /^Plan/ });
  await expect(link).toBeVisible(SLOW);
  await link.click();
  await expect(page).toHaveURL(/\/engine\?.*view=plan/);
  const con = page.locator("section[aria-labelledby=console]");
  const panel = con.getByRole("tabpanel", { name: "Plan" });
  await expect(panel.locator(".pl-line")).toContainText("Relate answered in", SLOW);
  await expect(panel.locator(".pl-line")).toContainText(/db hits?/);
  await expect(con.getByRole("tab", { name: "Plan" })).toHaveAttribute("aria-selected", "true");
  expect(problems).toEqual([]);
});

test("the Plan view names the index, opens an operator from the keyboard, and passes axe in both modes", async ({ page }) => {
  mkdirSync(SHOTS, { recursive: true });
  const problems = watchConsole(page);
  for (const mode of ["dark", "light"] as const) {
    await page.goto(`/engine?${new URLSearchParams({ cypher: QUERY, view: "plan" })}#console`);
    // the page opens in the saved mode; the toggle is what a visitor would press
    if ((await page.locator("html").getAttribute("data-mode")) !== mode) await page.getByRole("button", { name: /mode|theme|light|dark/i }).first().click();
    await expect(page.locator("html")).toHaveAttribute("data-mode", mode);
    const panel = page.getByRole("tabpanel", { name: "Plan" });
    await expect(panel.locator(".pl-line")).toContainText(/1 index seek/, SLOW);
    // the index is obvious: a chip, in the operator that seeks
    const chip = panel.locator(".pl-chip.index").first();
    await expect(chip).toContainText("range index b:Region(id)");
    await expect(chip).toContainText("id = 80");
    await expect(panel.locator(".pl-chip.scan")).toHaveCount(0);

    // keyboard: an operator is a button; Enter opens its measures and the layout does not move
    const rows = panel.locator(".pl-row");
    expect(await rows.count()).toBeGreaterThan(1);
    const first = rows.first();
    await first.focus();
    const before = await panel.boundingBox();
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("aria-expanded", "true");
    await expect(panel.locator(".pl-more:not([hidden])")).toContainText("Time in this operator");
    await page.keyboard.press("Enter");
    await expect(first).toHaveAttribute("aria-expanded", "false");
    expect((await panel.boundingBox())!.height).toBeCloseTo(before!.height, 0);

    await page.locator("#console").scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await expectAccessible(page);
    await page.getByRole("tab", { name: "Plan" }).first().scrollIntoViewIfNeeded();
    await page.locator("section[aria-labelledby=console] .rv").screenshot({ path: `${SHOTS}/plan-${mode}.png` });
  }
  expect(problems).toEqual([]);
});

test("the Table tab still sits beside Plan", async ({ page }) => {
  await page.goto(`/engine?${new URLSearchParams({ cypher: QUERY, view: "plan" })}#console`);
  // the console's own tabs: the engine room can draw another result panel further down
  const con = page.locator("section[aria-labelledby=console]");
  await expect(con.getByRole("tab", { name: "Plan" })).toBeVisible(SLOW);
  await con.getByRole("tab", { name: "Table" }).click();
  await expect(con.getByRole("tabpanel", { name: "Table" }).locator("table")).toBeVisible();
});
