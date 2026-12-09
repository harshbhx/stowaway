// Writes public/live-snapshot.json: the short version of results/live-score.json (the headline, when it ran and the
// five best-ranked signals) that the judges and scorecard pages show first and that /api/live-score falls back to when
// the daily value in KV is missing. The same function (worker/live.ts) makes the short version of the daily value.
// results/live-score.json is only read.
import { readFileSync, writeFileSync } from "node:fs";
import { slimLive } from "../worker/live.ts";

const root = new URL("../../../", import.meta.url);
const live = slimLive(JSON.parse(readFileSync(new URL("results/live-score.json", root), "utf8")), "snapshot");
if (!live) throw new Error("results/live-score.json is not a live score file");
writeFileSync(new URL("apps/web/public/live-snapshot.json", root), JSON.stringify(live) + "\n");
console.log(`live-snapshot.json: ${live.signals} signals among ${live.picksChecked} picks, run ${live.ranAt}`);
