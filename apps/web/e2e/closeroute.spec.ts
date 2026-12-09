// "What if this route closed?" on the map: pick a route, press the button, see the list before and after.
import { expect, test } from "@playwright/test";
import { closeFirstRoute, expectAccessible, setMode, watchConsole } from "./helpers";

for (const mode of ["dark", "light"] as const) {
  test(`closing a route shows the list before and after (${mode})`, async ({ page }) => {
    const problems = watchConsole(page);
    await setMode(page, mode);
    const answer = await closeFirstRoute(page);
    // counted, not described: at least one sentence with a count of names, and ranks in the table
    await expect(answer).toContainText(/\d+ names? (drops?|moves?|comes?|keeps?)|Nothing in .* changes/);
    await expect(answer.getByRole("row")).not.toHaveCount(1);
    await expect(answer).toContainText("transaction that was rolled back");
    await page.waitForTimeout(1200);
    await expectAccessible(page);
    expect(problems).toEqual([]);
  });
}

test("the graph is the same after closing a route: the same list, pressed twice", async ({ page }) => {
  const first = await closeFirstRoute(page);
  const rows = await first.getByRole("row").allInnerTexts();
  await page.getByRole("button", { name: "What if this route closed?" }).click();
  await expect(page.getByRole("status").filter({ hasText: "rolled back" }).getByRole("row")).toHaveCount(rows.length);
  expect(await page.getByRole("status").filter({ hasText: "rolled back" }).getByRole("row").allInnerTexts()).toEqual(rows);
});
