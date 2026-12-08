// Pip, the companion on every app page: it opens the Ask Pip drawer, explains the words STOWAWAY uses with
// no model, explains words the visitor selects on the page, and says plainly when it can't look further.
import { expect, test } from "@playwright/test";
import { expectAccessible, ready, setMode, watchConsole } from "./helpers";

const GRAPH = { timeout: 150_000 };

for (const mode of ["dark", "light"] as const) {
  test(`Ask Pip explains a word from the word list (${mode})`, async ({ page }) => {
    const problems = watchConsole(page);
    await setMode(page, mode);
    await page.goto("/watch");
    await ready(page);
    await page.getByRole("button", { name: "Ask Pip what something means" }).click();
    const drawer = page.getByRole("dialog", { name: "Ask Pip" });
    await expect(drawer).toBeVisible();
    // the suggestions fit the page: a watch list leans on its scores
    await drawer.getByRole("button", { name: "What does the score mean?" }).click();
    await expect(drawer).toContainText("The number the routes give each species on a list");
    await expect(drawer.getByRole("link", { name: "All of them" })).toHaveAttribute("href", "/docs/words");
    // typed in the box, a word's other spellings find it too
    await drawer.getByRole("textbox", { name: "Ask Pip what something means" }).fill("what's a stepping stone?");
    await page.keyboard.press("Enter");
    await expect(drawer.locator(".ask-answer").last()).toContainText("Stepping stone: A place many routes run through");
    await expectAccessible(page);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    expect(problems).toEqual([]);
  });
}

test("select words on a page and Pip explains them, or says why it can't", async ({ page }) => {
  await page.goto("/watch");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible(GRAPH);
  // select the heading's first word, as a visitor would with the mouse
  const word = await heading.evaluate((h) => {
    const text = h.firstChild!;
    const w = (text.textContent ?? "").split(" ")[0];
    const r = document.createRange();
    r.setStart(text, 0);
    r.setEnd(text, w.length);
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(r);
    return w;
  });
  await page.locator(".pip-select").getByRole("button", { name: "Ask Pip" }).click();
  const drawer = page.getByRole("dialog", { name: "Ask Pip" });
  await expect(drawer).toContainText(`What does "${word}" mean?`);
  // no word-list match and no Claude on this test server: Pip says so and points to the Ask page
  await expect(drawer).toContainText("Claude isn't set up on this site");
  await expect(drawer.getByRole("link", { name: "Ask page" })).toHaveAttribute("href", /\/ask\?q=/);
});

test("with Pip turned off, a plain Explain button stays", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("stowaway.pip.v1", JSON.stringify({ on: false, closed: [], seen: [] })));
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Ask Pip what something means" })).toHaveCount(0);
  await page.getByRole("button", { name: "Explain something on this page" }).click();
  await expect(page.getByRole("dialog", { name: "Ask Pip" })).toBeVisible();
});
