// Precompute the answers the first screens show, for every place (src/precompute/main.ts, lib/precomputed.ts).
//   cd apps/web
//   node --experimental-strip-types scripts/precompute.mts                  # every place, in parallel processes
//   node --experimental-strip-types scripts/precompute.mts --places 80,118  # only these places
//   node --experimental-strip-types scripts/precompute.mts --jobs 4         # how many processes (default 6)
//   node --experimental-strip-types scripts/precompute.mts --story          # only the start page's story (quick)
// Each process builds the graph in Node from public/graph/ (as the tab does) and takes its share of the places.
// The files only change when the exported graph does; commit them with it.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const argv = process.argv.slice(2);
const opt = (name: string) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const webDir = fileURLToPath(new URL("..", import.meta.url));
const places = opt("--places")?.split(",").map(Number);
const shard = opt("--shard")?.split("/").map(Number) as [number, number] | undefined;
const jobs = Number(opt("--jobs") ?? 6);

const storyOnly = argv.includes("--story");

if (!shard && !places && !storyOnly && jobs > 1) {
  // the parent: one child per share, each with its own graph; the first also writes common.json
  const started = Date.now();
  const runs = Array.from({ length: jobs }, (_, i) =>
    new Promise<number>((done) => {
      const child = spawn(process.execPath, ["--experimental-strip-types", fileURLToPath(import.meta.url), "--shard", `${i}/${jobs}`, ...(i === 0 ? ["--common"] : [])], { stdio: ["ignore", "inherit", "inherit"] });
      child.on("exit", (code) => done(code ?? 1));
    }),
  );
  const codes = await Promise.all(runs);
  process.stderr.write(`done in ${((Date.now() - started) / 60000).toFixed(1)} min\n`);
  process.exit(codes.some((c) => c !== 0) ? 1 : 0);
}

const { module } = await runnerImport<typeof import("../src/precompute/main.ts")>(fileURLToPath(new URL("../src/precompute/main.ts", import.meta.url)), {
  configFile: false,
  root: webDir,
  logLevel: "error",
  resolve: { alias: { "@queries": fileURLToPath(new URL("../../../queries", import.meta.url)) } },
});
const tag = shard ? `[${shard[0] + 1}/${shard[1]}] ` : "";
await module.main({ webDir, places, shard, storyOnly, common: argv.includes("--common") || !shard, log: (line) => process.stderr.write(`${tag}${line}\n`) });
