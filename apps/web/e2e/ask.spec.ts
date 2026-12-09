// The agent: the built-in planner answers with the queries it ran, and Claude's tool loop runs the same
// tools in the browser, on the visitor's key or the site's. Anthropic's API and the site's route are
// stubbed here: the test checks the loop, not the model, and never spends a key.
import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, watchConsole } from "./helpers";

const GRAPH = { timeout: 150_000 };
const SONNET = "claude-sonnet-5-5";

/** Pick who answers in the question box's selector. */
async function answerWith(page: Page, name: RegExp) {
  await page.getByRole("combobox", { name: "Who answers" }).click();
  await page.getByRole("option", { name }).click();
}

/** The lookups of the newest answer, one line each (not Claude's notes between them). */
const lookupLines = (page: Page) => page.locator(".ask-log .trace-line:not(.is-note)");

test("the built-in planner answers, shows each Relate query, and passes axe", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/ask");
  await page.getByText("Graph ready").waitFor(GRAPH);
  await page.getByText("Why is the Asian tiger mosquito on Spain's list in 2000?", { exact: true }).click();
  const answer = page.locator(".ask-answer");
  await expect(answer).toContainText("is number 1", GRAPH);
  await expect(answer).toContainText("Barbados");
  const lookups = lookupLines(page);
  await expect(lookups).toHaveCount(4);
  await expect(page.locator(".trace-summary")).toContainText("Looked it up in 4 steps");
  await lookups.nth(2).getByRole("button").first().click();
  await expect(page.getByText("queries/watchlist.cypher").first()).toBeVisible();
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("a link can carry a question", async ({ page }) => {
  await page.goto("/ask?q=Was%20the%20insect%20list%20for%20Spain%20in%202000%20right%3F");
  await expect(page.locator(".ask-answer")).toContainText("recorded in 2004", GRAPH);
  await expect(page.locator(".ask-answer").getByRole("link", { name: "Open this list with its stamps" })).toHaveAttribute("href", /reveal=1/);
});

test("each answer is kept in the graph's trail, read back after a reload, and can be cleared", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/ask?q=Was%20the%20insect%20list%20for%20Spain%20in%202000%20right%3F");
  await expect(page.locator(".ask-answer")).toContainText("recorded in 2004", GRAPH);
  const kept = page.locator(".ask-trail");
  await expect(kept).toContainText(/Kept in the graph: this answer is based on 2 lookups, which touched \d+ places and 20 species\./, GRAPH);
  await kept.getByRole("button").first().click();
  await expect(kept.locator(".tg svg")).toBeVisible();
  await expect(kept.getByRole("button", { name: /^Lookup 2, Check what really arrived/ })).toBeVisible();
  await expect(kept.getByText("queries/trail/answer_graph.cypher")).toBeVisible();

  // a new page opens the same graph from browser storage, and the trail with it
  await page.goto("/trail");
  await expect(page.getByRole("heading", { name: "Was the insect list for Spain in 2000 right?" })).toBeVisible(GRAPH);
  await expect(page.locator(".app-main")).toContainText("from 2 lookups: watch_list, what_arrived");
  await expect(page.getByText("queries/trail/by_tool.cypher")).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Clear the trail" }).click();
  await page.getByRole("button", { name: "Press again to clear it" }).click();
  await expect(page.getByRole("heading", { name: "Nothing kept yet" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("Claude's tool calls run on the graph in the tab, and its actions reach the page", async ({ page }) => {
  const problems = watchConsole(page);
  const bodies: { messages: { role: string; content: unknown }[]; tools: { name: string }[] }[] = [];
  await page.route("https://api.anthropic.com/v1/messages", async (route) => {
    const req = route.request();
    expect(req.headers()["x-api-key"]).toBe("sk-ant-test");
    expect(req.headers()["anthropic-dangerous-direct-browser-access"]).toBe("true");
    const body = req.postDataJSON();
    bodies.push(body);
    const turn = bodies.length;
    const reply =
      turn === 1 ? { stop_reason: "tool_use", content: [{ type: "text", text: "Looking up Spain's insect list as of 2000." }, { type: "tool_use", id: "t1", name: "watch_list", input: { place_id: 80, as_of: 2000, group: "insects", limit: 3 } }] }
      : turn === 2 ? { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t2", name: "add_to_shortlist", input: { species_id: 6178, place_id: 80, as_of: 2000, note: "top pick" } }, { type: "tool_use", id: "t3", name: "export_csv", input: { place_id: 80, as_of: 2000, group: "insects", limit: 5 } }] }
      : { stop_reason: "end_turn", content: [{ type: "text", text: "The top pick is ***Aedes albopictus***. I added it to your shortlist and prepared the CSV." }] };
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ id: `m${turn}`, type: "message", role: "assistant", model: body.model, ...reply }) });
  });

  await page.goto("/ask");
  await answerWith(page, /^Claude Sonnet 5\.5/);
  await page.getByLabel("Anthropic API key").fill("sk-ant-test");
  await page.getByLabel("Your question").fill("What were Spain's top insects in 2000? Shortlist the first and give me a CSV.");
  await page.getByRole("button", { name: "Send", exact: true }).click(GRAPH);
  await expect(page.locator(".ask-answer")).toContainText("I added it to your shortlist", GRAPH);

  // the tool result went back to the model, with the graph's real answer in it
  const result = (bodies[1].messages.at(-1)!.content as { type: string; content: string }[])[0];
  expect(result.type).toBe("tool_result");
  expect(result.content).toContain("Aedes albopictus");
  expect(bodies[0].tools.map((t) => t.name)).toContain("what_if");
  await expect(page.locator(".ask-note")).toContainText("Looking up Spain's insect list");
  await expect(lookupLines(page)).toHaveCount(3);
  await expect(page.locator(".ask-short")).toContainText("Aedes albopictus");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save Spain's list as CSV" }).click()]);
  expect(file.suggestedFilename()).toBe("stowaway-spain-2000-insects.csv");
  await expect(page.locator(".ask-by")).toContainText("Claude Sonnet 5.5 with your key");
  expect(problems).toEqual([]);
});

test("a refused key is explained, not swallowed", async ({ page }) => {
  await page.route("https://api.anthropic.com/v1/messages", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }) }),
  );
  await page.goto("/ask");
  await answerWith(page, /^Claude Sonnet 5\.5/);
  await page.getByLabel("Anthropic API key").fill("sk-ant-wrong");
  await page.getByLabel("Your question").fill("What should India watch for?");
  await page.getByRole("button", { name: "Send", exact: true }).click(GRAPH);
  await expect(page.getByText("Anthropic didn't accept that API key.")).toBeVisible(GRAPH);
});

test("says plainly when it can't read a question, and offers a way to report a wrong answer", async ({ page }) => {
  await page.goto("/ask?q=%3F");
  const answer = page.locator(".ask-answer");
  await expect(answer).toContainText("I couldn't find a place or a species in that question", GRAPH);
  await expect(page.locator(".ask-log")).toHaveCount(0);
  await expect(answer.getByRole("link", { name: "Answer looks wrong? Tell us" })).toHaveAttribute("href", /github\.com\/harshbhx\/stowaway\/issues\/new\?title=Wrong%20answer/);
  // the agent's limits sit next to the question box
  await expect(page.locator(".ask-scope")).toContainText("can be wrong");
});

test("on the site's key, Claude needs no setup and the page sends only the conversation", async ({ page }) => {
  const problems = watchConsole(page);
  const posts: Record<string, unknown>[] = [];
  await page.route("https://api.anthropic.com/**", (route) => route.abort());
  await page.route("**/api/claude", async (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true, models: [SONNET, "claude-haiku-5-5"] }) });
    expect(req.headers()["x-api-key"]).toBeUndefined();
    const body = req.postDataJSON();
    posts.push(body);
    const reply =
      posts.length === 1 ? { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "watch_list", input: { place_id: 80, as_of: 2000, group: "insects", limit: 3 } }] }
      : { stop_reason: "end_turn", content: [{ type: "text", text: "Spain's top insect in 2000 was ***Aedes albopictus***." }] };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: `m${posts.length}`, type: "message", role: "assistant", model: body.model, ...reply }) });
  });

  await page.goto("/ask");
  // Claude is the default answerer, and there is no key to type
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await expect(page.getByLabel("Anthropic API key")).toHaveCount(0);
  await page.getByText("Graph ready").waitFor(GRAPH);
  await page.getByLabel("Your question").fill("What was Spain's top insect in 2000?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".ask-answer")).toContainText("Aedes albopictus", GRAPH);
  await expect(page.locator(".ask-by")).toContainText("Claude Sonnet 5.5, on the site's key");
  // the page sends the model and the conversation; the route adds its own prompt, tools and key
  expect(Object.keys(posts[0]).sort()).toEqual(["messages", "model"]);
  expect(posts[0].model).toBe(SONNET);
  await expect(lookupLines(page)).toHaveCount(1);
  await expectAccessible(page);
  expect(problems).toEqual([]);
});

test("when the site's key is refused, the built-in planner takes over", async ({ page }) => {
  await page.route("**/api/claude", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true, models: [SONNET] }) })
      : route.fulfill({ status: 502, contentType: "application/json", body: JSON.stringify({ type: "error", error: { type: "site_key", message: "Anthropic refused the site's key." } }) }),
  );
  await page.goto("/ask");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5", GRAPH);
  await page.getByText("Graph ready").waitFor(GRAPH);
  await page.getByLabel("Your question").fill("Was the insect list for Spain in 2000 right?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("The built-in planner answers for now")).toBeVisible(GRAPH);
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Built-in planner");
  await page.getByRole("button", { name: "Ask again" }).click();
  await expect(page.locator(".ask-answer")).toContainText("recorded in 2004", GRAPH);
  await expect(page.locator(".ask-by")).toContainText("built-in planner");
});

test("a question in the link goes to Claude on the site's key when it is available", async ({ page }) => {
  const posts: Record<string, unknown>[] = [];
  await page.route("**/api/claude", async (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ available: true, models: [SONNET, "claude-haiku-5-5"] }) });
    const body = req.postDataJSON();
    posts.push(body);
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "m1", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", content: [{ type: "text", text: "Spain has many insects." }] }) });
  });
  await page.goto("/ask?q=" + encodeURIComponent("What was Spain's top insect in 2000?"));
  await expect(page.locator(".ask-answer")).toContainText("Spain has many insects", GRAPH);
  expect(posts).toHaveLength(1);
  expect(posts[0].model).toBe(SONNET);
  await expect(page.locator(".ask-by")).toContainText("Claude Sonnet 5.5, on the site's key");
  await expect(page.getByRole("combobox", { name: "Who answers" })).toContainText("Claude Sonnet 5.5");
});
