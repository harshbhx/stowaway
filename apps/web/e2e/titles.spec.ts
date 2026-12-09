import { expect, test } from "@playwright/test";

// every page names itself in the tab and in history; before, all of them said the start page's line
const PAGES: [string, string][] = [
  ["/judges", "For judges · STOWAWAY"],
  ["/scorecard", "The scorecard · STOWAWAY"],
  ["/engine", "The engine room · STOWAWAY"],
  ["/dashboard", "Overview · STOWAWAY"],
  ["/map", "Map of routes · STOWAWAY"],
  ["/watch", "Watch list · STOWAWAY"],
  ["/species", "Follow a species · STOWAWAY"],
  ["/ask", "Ask the agent · STOWAWAY"],
  ["/shortlist", "Shortlist · STOWAWAY"],
  ["/trail", "The agent's trail · STOWAWAY"],
  ["/no-such-page", "Page not found · STOWAWAY"],
];

for (const [path, title] of PAGES) {
  test(`${path} has its own title`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  });
}

test("the start page keeps its full title, and moving between pages updates it", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/^STOWAWAY · Which foreign species/);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Watch list", exact: true }).first().click();
  await expect(page).toHaveTitle("Watch list · STOWAWAY");
});
