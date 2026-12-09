// The agent as the site's way in: answers drawn from their own lookups (a watch list, a checked list, a map, a what-if,
// a count), every lookup a card with the Cypher it ran and a way to run it again, the conversation kept for the session,
// and the start page's question box. Claude's side is stubbed (the site's route), so no key is spent; the tools run on
// the real graph in the tab.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, setMode, watchConsole } from "./helpers";

const GRAPH = { timeout: 150_000 };
const SONNET = "claude-sonnet-5-5";
type Reply = { stop_reason: string; content: unknown[] };

/** Claude on the site's key, answering from a script: each POST gets the next reply. */
async function siteClaude(page: Page, replies: Reply[], delay = 0) {
  let n = 0;
  await page.route("https://api.anthropic.com/**", (route) => route.abort());
  await page.route("**/api/claude", async (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true, models: [SONNET, "claude-haiku-5-5"] }) });
    const body = req.postDataJSON();
    const reply = replies[Math.min(n++, replies.length - 1)];
    if (delay) await new Promise((r) => setTimeout(r, delay));
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: `m${n}`, type: "message", role: "assistant", model: body.model, ...reply }) }).catch(() => undefined);
  });
}
const use = (id: string, name: string, input: Record<string, unknown>) => ({ type: "tool_use", id, name, input });

test("the planner's answer draws the list it read, and every lookup shows its Cypher", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/ask");
  await page.getByText("Graph ready").waitFor(GRAPH);
  // the empty state: three questions, each saying what it will show
  await expect(page.locator(".ask-ex li")).toHaveCount(3);
  await page.getByRole("button", { name: "Why is the Asian tiger mosquito on Spain's list in 2000?" }).click();
  await expect(page.locator(".ask-answer")).toContainText("is number 1", GRAPH);

  const list = page.locator(".viz-list");
  await expect(list).toContainText("Spain's watch list");
  await expect(list.locator(".vrow.is-focus")).toContainText("Asian tiger mosquito");
  await expect(list.getByRole("link", { name: "Open the watch list" })).toHaveAttribute("href", "/watch?place=80&year=2000&group=insects");
  await expect(page.locator(".viz-routes").getByRole("link", { name: "Open the map of routes" })).toHaveAttribute("href", "/map?place=80&year=2000&group=insects");
  await list.getByRole("radio", { name: "Graph" }).click();
  await expect(list.locator(".gv svg")).toBeVisible();

  // a visual says which lookup it was drawn from, and opens it: the Cypher, its rows, a way to run it again
  await list.getByRole("button", { name: /Drawn from the rows of watch_list/ }).click();
  const card = page.locator(".trace-line.step", { hasText: "Rank the watch list" });
  await expect(card.getByText("queries/watchlist.cypher")).toBeVisible();
  // the card's header is brought into view (not the middle of a tall card) and holds the keyboard's focus
  await expect(card.locator(".tool-trigger")).toBeFocused();
  await expect(card.locator(".tool-trigger")).toBeInViewport({ ratio: 1 });
  await expect(card.locator("pre").first()).toContainText("MATCH");
  await expect(card.getByText("What the planner read")).toBeVisible();
  const run = card.getByRole("link", { name: "Run it in the engine room" }).first();
  await expect(run).toHaveAttribute("href", /^\/engine\?cypher=.*&routes=2000#console$/);

  // and what to ask next comes from the rows: number 2 on the same list
  await expect(page.locator(".ask-next")).toContainText("Why is the honey bee on Spain's list in 2000?");
  await expectAccessible(page);

  // the engine room runs the same query, with its parameters written in
  await run.click();
  await expect(page).toHaveURL(/\/engine\?cypher=/);
  await expect(page.getByRole("textbox", { name: "Cypher query" })).toHaveValue(/id: 80/);
  await expect(page.locator("section[aria-labelledby=console] table")).toBeVisible(GRAPH);
  expect(problems).toEqual([]);
});

test("a checked list shows what arrived, and the conversation is kept for the session", async ({ page }) => {
  await setMode(page, "light");
  await page.goto("/ask?q=Was%20the%20insect%20list%20for%20Spain%20in%202000%20right%3F");
  await expect(page.locator(".ask-answer")).toContainText("recorded in 2004", GRAPH);
  const list = page.locator(".viz-list");
  await expect(list).toContainText(/\d+ of 20/);
  await expect(list.locator(".outcome.arrived").first()).toContainText("Arrived 2004");
  await expect(list.getByRole("link", { name: "Open it with what arrived" })).toHaveAttribute("href", /reveal=1/);
  await expectAccessible(page);
  await page.reload();
  await expect(page.locator(".ask-turn")).toHaveCount(1, GRAPH);
  await expect(page.locator(".viz-list")).toContainText("Arrived 2004");
  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.locator(".ask-ex li")).toHaveCount(3);
});

/** The components Claude asks for in its final message, A2UI-style: a flat list, every value bound to a tool call. */
const p = (path: string) => ({ "@path": path });
const SURFACE = {
  version: "1.0",
  createSurface: {
    surfaceId: "answer",
    catalogId: "https://stowaway.byharsh.cv/a2ui/v1",
    components: [
      { id: "root", component: "Column", children: ["map", "figures", "whatif", "counts", "query"] },
      { id: "map", component: "SpeciesMap", places: p("/calls/b/output/places"), species: p("/calls/a/output/matches/0") },
      { id: "figures", component: "StatRow", title: "In figures", stats: [{ label: "Places ranked", value: { "@count": "/calls/b/output/places" } }, { label: "Hypothetical records left", value: p("/calls/c/output/hypothetical_records_left_in_graph") }] },
      { id: "whatif", component: "WhatIf", result: p("/calls/c/output"), species: p("/calls/a/output/matches/0") },
      { id: "counts", component: "BarChart", rows: p("/calls/d/output/rows"), label: "place", value: "records", title: "Most first records" },
      { id: "query", component: "CypherCard", query: p("/calls/d/queries/0") },
    ],
  },
};

test("Claude's answers are drawn too: where a species goes next, a what-if, a count", async ({ page }) => {
  const problems = watchConsole(page);
  await siteClaude(page, [
    { stop_reason: "tool_use", content: [{ type: "text", text: "Looking the species up." }, use("a", "find_species", { name: "brown marmorated stink bug" })] },
    { stop_reason: "tool_use", content: [use("b", "where_next", { species_id: 9524, as_of: 2023, limit: 8 }), use("c", "what_if", { species_id: 9524, found_in_place_id: 126, place_id: 86, as_of: 2010 })] },
    { stop_reason: "tool_use", content: [use("d", "run_cypher", { query: "MATCH (:Taxon)-[:RECORDED_IN]->(p:Region) RETURN p.name AS place, count(*) AS records ORDER BY records DESC LIMIT 5" })] },
    { stop_reason: "end_turn", content: [{ type: "text", text: `It could turn up next in the places drawn above.\n\n\`\`\`a2ui\n${JSON.stringify(SURFACE)}\n\`\`\`` }] },
  ]);
  await page.goto("/ask");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await page.getByText("Graph ready").waitFor(GRAPH);
  await page.getByLabel("Your question").fill("Where will the brown marmorated stink bug turn up next?");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ask-answer")).toContainText("drawn above", GRAPH);
  // a question that names no place is asked about the visitor's, and says so
  await expect(page.locator(".ask-q-place")).toContainText("your place");

  const next = page.locator(".viz-next");
  await expect(next).toContainText("Where the brown marmorated stink bug could be recorded next");
  await expect(next.getByRole("link", { name: "Follow it on the map" })).toHaveAttribute("href", "/species?taxon=9524&year=2023");
  await expect(next.locator(".cmap svg")).toBeVisible();
  const whatif = page.locator(".viz-whatif");
  await expect(whatif).toContainText("If the brown marmorated stink bug were found in Italy");
  await expect(whatif).toContainText("#164");
  await expect(whatif).toContainText("#37");
  await expect(whatif).toContainText("no hypothetical record is left in the graph");
  await expect(whatif.getByRole("link", { name: "Open France's list" })).toHaveAttribute("href", "/watch?place=86&year=2010&group=all");
  await expect(page.locator(".viz-chart .vbar-row")).toHaveCount(5);
  await expect(page.locator(".viz-chart")).toContainText("Most first records");
  // drawn from Claude's own message, in its order, and the block itself never shows as text
  await expect(page.locator(".ask-viz")).toHaveAttribute("data-surface", "message");
  await expect(page.locator(".ask-viz > .viz")).toHaveCount(5);
  await expect(page.locator(".viz-stats .vstat").first()).toContainText("8");
  await expect(page.locator(".viz-cypher")).toContainText("RECORDED_IN");
  await expect(page.locator(".ask-answer")).not.toContainText("createSurface");
  await expect(page.locator(".ask-note")).toContainText("Looking the species up.");
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("a message whose bindings point nowhere falls back to the lookups' own drawing", async ({ page }) => {
  // well formed, but bound to a call that never ran: nothing of it resolves
  const lost = { version: "1.0", createSurface: { surfaceId: "answer", components: [{ id: "root", component: "WatchList", rows: { "@path": "/calls/nowhere/output/species" } }] } };
  await siteClaude(page, [
    { stop_reason: "tool_use", content: [use("a", "watch_list", { place_id: 80, as_of: 2000, group: "insects", limit: 3 })] },
    { stop_reason: "end_turn", content: [{ type: "text", text: `Spain's top insect in 2000 was the Asian tiger mosquito. The list is drawn below.\n\n\`\`\`a2ui\n${JSON.stringify(lost)}\n\`\`\`` }] },
  ]);
  await page.goto("/ask");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await page.getByText("Graph ready").waitFor(GRAPH);
  await page.getByLabel("Your question").fill("What was Spain's top insect in 2000?");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ask-answer")).toContainText("Asian tiger mosquito", GRAPH);
  await expect(page.locator(".ask-viz")).toHaveAttribute("data-surface", "steps");
  await expect(page.locator(".ask-viz .viz").first()).toBeVisible();
  await expect(page.locator(".ask-viz-note")).toHaveCount(0);
});

test("components that don't check out leave the answer as text", async ({ page }) => {
  // a figure Claude wrote itself, not bound to a tool result
  const made = { version: "1.0", createSurface: { surfaceId: "answer", components: [{ id: "root", component: "StatRow", stats: [{ label: "Species on the list", value: 99 }] }] } };
  await siteClaude(page, [
    { stop_reason: "tool_use", content: [use("a", "watch_list", { place_id: 80, as_of: 2000, group: "insects", limit: 3 })] },
    { stop_reason: "end_turn", content: [{ type: "text", text: `Spain's top insect in 2000 was the Asian tiger mosquito.\n\n\`\`\`a2ui\n${JSON.stringify(made)}\n\`\`\`` }] },
  ]);
  await page.goto("/ask");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await page.getByText("Graph ready").waitFor(GRAPH);
  await page.getByLabel("Your question").fill("What was Spain's top insect in 2000?");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ask-answer")).toContainText("Asian tiger mosquito", GRAPH);
  await expect(page.locator(".ask-viz-note")).toContainText("didn't check out");
  await expect(page.locator(".viz")).toHaveCount(0);
  await expect(page.locator(".ask-reply")).not.toContainText("Species on the list");
});

test("an answer can be stopped, with Escape or the stop button", async ({ page }) => {
  const problems = watchConsole(page);
  await siteClaude(page, [{ stop_reason: "end_turn", content: [{ type: "text", text: "Too late." }] }], 8000);
  await page.goto("/ask");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await page.getByText("Graph ready").waitFor(GRAPH);
  // "/" goes to the question box from anywhere on the page
  await page.locator("h1").click();
  await page.keyboard.press("/");
  await page.keyboard.type("What should Spain watch for next?");
  await page.keyboard.press("Enter");
  await expect(page.locator(".ask-wait")).toContainText("Claude Sonnet 5.5 is reading your question");
  await page.keyboard.press("Escape");
  await expect(page.getByText("Stopped. Ask again for a full answer.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Send", exact: true })).toBeVisible();
  // stopping is not an error: nothing reaches the console
  expect(problems).toEqual([]);
});

test("the start page asks the agent about the visitor's place", async ({ browser }) => {
  const context = await browser.newContext({ locale: "en-GB" });
  const page = await context.newPage();
  const problems = watchConsole(page);
  await page.goto("/");
  const box = page.getByRole("textbox", { name: "Your question for the agent" });
  await expect(page.locator(".hero-ask .astryx-chat-composer-input")).toContainText("Ask what could reach the United Kingdom, and why");
  await expect(page.getByRole("list", { name: "Questions to start with" }).getByRole("button").first()).toHaveText("What should the United Kingdom watch for next?");
  await box.fill("Which insects could reach us?");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/ask/);
  await expect(page.locator(".ask-turn")).toHaveCount(1, GRAPH);
  await expect(page.locator(".ask-q-place")).toContainText("United Kingdom");
  await expect(page.locator(".viz-list")).toContainText("United Kingdom's watch list", GRAPH);
  await expect(page.locator(".viz-list")).toContainText("Insects");
  expect(problems).toEqual([]);
  await context.close();
});
