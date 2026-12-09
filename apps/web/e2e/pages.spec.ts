// Every page opens, shows live results from Relate, logs no errors and has no accessibility violations,
// in both colour modes.
import { expect, test } from "@playwright/test";
import { expectAccessible, ready, setMode, watchConsole } from "./helpers";

const PAGES: { name: string; path: string; ready: string }[] = [
  { name: "landing", path: "/", ready: ".outcome" },
  { name: "overview", path: "/dashboard", ready: ".track-card .per100, .track-card .card-body" },
  { name: "map", path: "/map?place=80&year=2000", ready: ".route-list li" },
  { name: "shortlist", path: "/shortlist", ready: "h1" },
  { name: "judges", path: "/judges", ready: ".crit" },
  { name: "watch list", path: "/watch?place=80&year=2000&group=insects", ready: ".species-list li" },
  { name: "species", path: "/species?taxon=6178&year=2000", ready: ".species-list li" },
  { name: "routes (old address)", path: "/routes?place=80&year=2000", ready: ".route-list li" },
  { name: "scorecard", path: "/scorecard", ready: ".verdict" },
  { name: "engine", path: "/engine", ready: "[data-graph=ready] h2#queries" },
  { name: "ask", path: "/ask", ready: "text=Graph ready" },
  { name: "trail (empty)", path: "/trail", ready: "text=Nothing kept yet" },
  { name: "not found", path: "/no-such-page", ready: "h1" },
];

for (const mode of ["dark", "light"] as const) {
  for (const p of PAGES) {
    test(`${p.name} (${mode})`, async ({ page }) => {
      const problems = watchConsole(page);
      await setMode(page, mode);
      await page.goto(p.path);
      await ready(page, p.ready);
      await page.waitForTimeout(1200); // let entrance animations finish: axe measures contrast on the final frame
      await expectAccessible(page);
      expect(problems).toEqual([]);
    });
  }
}
