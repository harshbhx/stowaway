// The question box. On the start page it is there before the graph: it follows the place picked above it, says who
// answers, suggests questions for the place, and folds away an example answer drawn from saved rows; a question goes
// to Ask with the place. On Ask the same box says
// who answers and on whose key. The site's Claude route is stubbed in every test, so nothing reaches a model.
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { expectAccessible, setMode, watchConsole } from "./helpers";

const GRAPH = { timeout: 150_000 };
const SPAIN = 80;

/** The site's Claude route, answering only whether Claude is on; a question sent to it is refused. */
async function stubSite(target: Page | BrowserContext, available: boolean) {
  await target.route("https://api.anthropic.com/**", (route) => route.abort());
  await target.route("**/api/claude", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(available ? { available: true, models: ["claude-sonnet-5-5", "claude-haiku-5-5"] } : { available: false, models: [] }) })
      : route.abort(),
  );
}

/** A visitor who chose Spain on an earlier visit. */
async function fromSpain(page: Page) {
  await page.addInitScript((id) => {
    try {
      localStorage.setItem("stowaway.place.v1", String(id));
      localStorage.setItem("stowaway.place-name.v1", JSON.stringify({ id, name: "Spain" }));
    } catch {
      /* storage blocked */
    }
  }, SPAIN);
}

/** No graph at all: its files, the engine and the place list never arrive. */
async function noGraph(page: Page) {
  await page.route("**/graph/**", (route) => route.abort());
  await page.route("**/*.wasm", (route) => route.abort());
}

const box = (page: Page) => page.getByRole("textbox", { name: "Your question for the agent" });

test("the start page's box, its questions and the example are there without the graph", async ({ page }) => {
  await stubSite(page, false);
  await fromSpain(page);
  await noGraph(page);
  await page.goto("/");
  await expect(box(page)).toBeVisible({ timeout: 10_000 });
  const asks = page.getByRole("list", { name: "Questions to start with" }).getByRole("button");
  await expect(asks).toHaveText(["What should Spain watch for next?", "Was Spain's 2000 list right?", "Where will the Asian tiger mosquito go next?"]);
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeDisabled();
  await expect(page.locator(".hero-ask .pwho")).toHaveText("The built-in planner answers, from graph lookups you can see.");
  // one place picker on the fold: the box has none of its own
  await expect(page.locator(".hero-ask").getByRole("combobox")).toHaveCount(0);
  // the example is folded behind one line, and opens onto a real answer component drawn from rows saved from the graph
  const example = page.getByRole("region", { name: "An example answer" });
  const reveal = example.getByRole("button", { name: "See an example answer, from a real lookup" });
  await expect(reveal).toHaveAttribute("aria-expanded", "false");
  await expect(example.locator(".viz-list")).toBeHidden();
  await reveal.click();
  await expect(example.locator(".viz-list")).toContainText("Spain's watch list");
  await expect(example.locator(".vrow")).toHaveCount(3);
  await expect(example.getByRole("link", { name: "ask it live" })).toHaveAttribute("href", "/ask?q=What+should+Spain+watch+for+next%3F&place=80");

  // a suggested question goes straight to Ask, with the place
  await asks.nth(1).click();
  await expect(page).toHaveURL(/\/ask\?q=Was\+Spain%27s\+2000\+list\+right%3F&place=80$/);
});

test("Enter sends a question, Shift+Enter starts a new line, and / finds the box", async ({ page }) => {
  await stubSite(page, false);
  await fromSpain(page);
  await noGraph(page);
  await page.goto("/");
  await expect(box(page)).toBeVisible({ timeout: 10_000 });
  await page.locator("h1").first().click();
  await page.keyboard.press("/");
  await expect(box(page)).toBeFocused();
  await page.keyboard.type("Which insects");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("could reach us?");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ask\?q=Which\+insects(%0A|\+)could\+reach\+us%3F&place=80$/);
});

test("the box says when Claude answers, on the start page and on Ask", async ({ page }) => {
  await stubSite(page, true);
  await fromSpain(page);
  await page.goto("/");
  await expect(page.locator(".hero-ask .pwho")).toHaveText("Claude Sonnet 5.5 answers, from graph lookups you can see.");
  await expect(page.locator(".hero-ask .pwho")).toHaveClass(/is-claude/);
  await page.goto("/ask");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await expect(page.locator(".ask-dock .pwho")).toContainText("Claude Sonnet 5.5 answers on the site's key");
  // Ask has no picker of its own above the box, so the place stays in it
  await expect(page.locator(".ask-dock .astryx-token")).toContainText("Spain");
  await expect(page.locator(".ask-scope")).toContainText("can be wrong");
});

for (const mode of ["dark", "light"] as const) {
  test(`the start page and Ask pass axe with the new box, ${mode}`, async ({ page }) => {
    const problems = watchConsole(page);
    await setMode(page, mode);
    await stubSite(page, false);
    await fromSpain(page);
    await page.goto("/");
    const example = page.getByRole("region", { name: "An example answer" });
    await expectAccessible(page);
    await example.getByRole("button", { name: "See an example answer, from a real lookup" }).click();
    await expect(example.locator(".viz-list")).toBeVisible();
    await expect(page.locator(".hero-ask .pwho")).toHaveClass(/is-planner/);
    await expectAccessible(page);

    await page.goto("/ask");
    await page.getByText("Graph ready").waitFor(GRAPH);
    await expect(page.locator(".ask-dock .pwho")).toContainText("The built-in planner answers");
    await expectAccessible(page);
    expect(problems).toEqual([]);
  });
}
