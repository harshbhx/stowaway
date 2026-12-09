// The "Live: early signals since sealing" card on the judges and scorecard pages, and the route behind it. Preview
// serves /api/live-score from the committed snapshot (public/live-snapshot.json), so the card shows the submission's numbers.
import { expect, test } from "@playwright/test";
import { expectAccessible, watchConsole } from "./helpers";

test("the route answers from the committed snapshot, never an error", async ({ request }) => {
  const r = await request.get("/api/live-score");
  expect(r.status()).toBe(200);
  expect(r.headers()["cache-control"]).toContain("max-age");
  const j = await r.json();
  expect(j.available).toBe(true);
  expect(j.source).toBe("snapshot");
  expect(j.best).toHaveLength(5);
  expect((await request.post("/api/live-score", { data: "{}" })).status()).toBe(405);
});

for (const path of ["/judges", "/scorecard"]) {
  test(`${path} shows the live card from the snapshot`, async ({ page }) => {
    const problems = watchConsole(page);
    await page.goto(path);
    const card = page.getByRole("region", { name: "Live: early signals since sealing" });
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByText("256 signals")).toBeVisible();
    await expect(card.getByText("12,904 sealed picks checked")).toBeVisible();
    await expect(card.getByText("Last ran on")).toBeVisible();
    await expect(card.getByRole("listitem")).toHaveCount(5);
    await expect(card.getByRole("link", { name: /See these records on GBIF/ }).first()).toHaveAttribute("href", /^https:\/\/www\.gbif\.org\//);
    await expect(card.getByRole("link", { name: /All signals, on GitHub/ })).toHaveAttribute("href", /LIVE-SCORE\.md$/);
    await expect(card.getByText("a signal, not a confirmed first record")).toBeVisible();
    await page.waitForTimeout(1200);
    await expectAccessible(page);
    expect(problems).toEqual([]);
  });
}

test("the page still shows the card from the snapshot when the live route fails", async ({ page }) => {
  await page.route("**/api/live-score", (route) => route.fulfill({ status: 500, body: "boom" }));
  await page.goto("/judges");
  await expect(page.getByRole("region", { name: "Live: early signals since sealing" }).getByText("256 signals")).toBeVisible();
});
