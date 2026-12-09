// The engine room's graph view: a ready-made graph query draws its nodes and relationships with a legend, a node
// can be read with the keyboard, the table is one tab away, and a console query of bare relationships is drawn whole
// (the ends it left out are fetched). Axe runs on the page with the drawing on it.
import { expect, test } from "@playwright/test";
import { expectAccessible, ready, watchConsole } from "./helpers";

const SLOW = { timeout: 150_000 };

test("a ready-made graph query draws the routes into Spain, with a legend, and a node reads from the keyboard", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/engine");
  await ready(page, "h2#draw");
  // the schema is drawn as soon as the graph is open: Relate's db.schema.visualization()
  const draw = page.locator("section[aria-labelledby=draw]");
  await expect(draw.locator("figure.rg .rg-node").first()).toBeVisible(SLOW);
  await expect(draw.getByText("queries/indexes.cypher")).toBeVisible();

  await draw.getByRole("button", { name: /The routes into Spain/ }).click();
  const fig = draw.locator("figure.rg");
  await expect(draw.getByText("queries/graph/routes_into.cypher").last()).toBeVisible(SLOW);
  // 20 routes into Spain: 20 places, Spain, and the world regions they sit in
  await expect.poll(() => fig.locator(".rg-node").count(), SLOW).toBeGreaterThan(21);
  await expect(fig.locator(".rg-legend")).toContainText("Region");
  await expect(fig.locator(".rg-legend")).toContainText("Subregion");
  await expect(fig.locator(".rg-legend")).toContainText("ROUTE");
  await expect(fig.locator(".rg-rel")).toHaveCount(40);

  // keyboard: one node is in the tab order; the arrow keys move along the nodes; Enter reads one. The first node is
  // the first route's start, a place with a route into Spain.
  await expect(fig.locator(".rg-node[tabindex='0']")).toHaveCount(1);
  await fig.locator(".rg-node[tabindex='0']").focus();
  await page.keyboard.press("ArrowRight");
  await expect(fig.locator(".rg-node").nth(1)).toBeFocused();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(fig.locator(".rg-node").first()).toHaveAttribute("aria-pressed", "true");
  await expect(fig.locator(".rg-panel")).toContainText("elementId");
  // the panel lists the node's relationships; picking its route reads the route
  await fig.locator(".rg-panel .rg-rels-list button", { hasText: ":ROUTE" }).first().click();
  await expect(fig.locator(".rg-panel")).toContainText("asOf");
  await expect(fig.locator(".rg-panel")).toContainText("insects");

  await draw.getByRole("tab", { name: "Table" }).click();
  await expect(draw.getByRole("tabpanel", { name: "Table" }).locator("table")).toContainText(":ROUTE");
  await draw.getByRole("tab", { name: "Graph" }).click();
  await expect(fig.locator(".rg-node").first()).toBeVisible();

  await page.waitForTimeout(800);
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("a console query of bare relationships is drawn with the nodes at their ends", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/engine");
  await ready(page, "h2#queries");
  const console = page.locator("section[aria-labelledby=console]");
  await console.getByRole("textbox", { name: "Cypher query" }).fill("MATCH (:Region)-[r:IN]->(:Subregion {name: 'Australasia'}) RETURN r LIMIT 6");
  await console.getByRole("button", { name: "Run", exact: true }).click();
  const fig = console.locator("figure.rg");
  await expect(fig.locator(".rg-rel")).toHaveCount(6, SLOW);
  await expect(fig.locator(".rg-node")).toHaveCount(7);
  await expect(console.getByText(/Fetched with one more read/)).toBeVisible();
  expect(problems).toEqual([]);
});
