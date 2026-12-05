// The numbers the film says and shows, in one file. Edit research.json, then `npm run numbers`:
// the scenes that use it and their narration are made again, nothing else. Every number here is in
// the repository (README, results/, docs/) or cited on screen.
import data from "./research.json";

export const RESEARCH = data;
const r2000 = data.backtest.rows.find((r) => r.asOf === 2000)!;
const r1990 = data.backtest.rows.find((r) => r.asOf === 1990)!;
export const RATIO = {
  y2000: Math.round((r2000.graph / r2000.size) * 10) / 10,
  y1990: Math.round((r1990.graph / r1990.size) * 10) / 10,
};
export const TESTS = data.tests.pipeline + data.tests.unit + data.tests.browser;
/** What the narration's {tokens} stand for (src/script.json). scripts/script.py fills them the same way. */
export const TOKENS: Record<string, string> = {
  records: data.records.toLocaleString("en-US"),
  places: String(data.places),
  routes: data.routes.toLocaleString("en-US"),
  tools: String(data.tools),
  tests: String(TESTS),
  verify: String(data.verifySeconds),
  cost: String(data.cost.usdBillions),
  ratio2000: RATIO.y2000.toFixed(1),
};
export const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, k: string) => TOKENS[k] ?? `{${k}}`);
