// A link that names a place (?place=) makes it the visitor's place, as if picked: the sidebar's picker names it, the
// page shows it, and the next page opened without a place in its address starts on it.
import { expect, test } from "@playwright/test";
import { watchConsole } from "./helpers";

const picker = (page: import("@playwright/test").Page) => page.getByRole("button", { name: /^Your place/ });

test("a link with ?place= makes the picker and every page follow that place", async ({ page }) => {
  const problems = watchConsole(page);
  // a fresh browser whose place was the United States before the link
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("stowaway.place.v1", "256");
    }
  });
  await page.goto("/map?place=67");
  await expect(picker(page)).toContainText("Germany");
  await expect(page.locator("h1")).toContainText("Germany");

  await page.goto("/watch?place=80");
  await expect(picker(page)).toContainText("Spain");
  await expect(page.locator("h1")).toHaveText("Expected in Spain");

  // kept as the visitor's place: a page without ?place= opens on Spain
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Spain");
  await expect(picker(page)).toContainText("Spain");
  expect(problems).toEqual([]);
});
