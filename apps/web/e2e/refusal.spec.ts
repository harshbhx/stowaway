// The built-in planner refuses what the graph can't answer, in the page: it says so and names the missing fact.
import { expect, test } from "@playwright/test";
import { watchConsole } from "./helpers";

const GRAPH = { timeout: 150_000 };

test("Ask: a question about harm is refused plainly, with the nearest thing it can answer", async ({ page }) => {
  const problems = watchConsole(page);
  await page.goto("/ask?q=" + encodeURIComponent("How harmful is the Asian tiger mosquito in Spain?"));
  const answer = page.locator(".ask-answer");
  await expect(answer).toContainText("I can't answer that from the graph.", GRAPH);
  await expect(answer).toContainText("no harm or impact data");
  await expect(answer).toContainText("What it can answer instead.");
  expect(problems).toEqual([]);
});
