// Renders the film one scene at a time, joins the scenes and lays the sound under them.
//
//   node scripts/build.mjs                    # every scene that has no file yet, then the film
//   node scripts/build.mjs --only hint,try    # re-render just these scenes, then the film
//   node scripts/build.mjs --all              # every scene again
//   node scripts/build.mjs --scale=0.5        # a quick draft (960 x 540), kept apart in out/draft/
//
// Each scene is its own file (out/scenes/<id>.mp4) with the same encoder settings, so changing one
// scene means rendering only that scene: the join copies the others as they are. The sound comes
// from public/mix.wav (scripts/score.py), which is rebuilt first so every cue follows the new timings.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}`));
const scale = Number((arg("scale") || "--scale=1").split("=")[1]);
const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx > 0 ? process.argv[onlyIdx + 1].split(",") : null;
const dir = path.join(root, scale === 1 ? "out/scenes" : "out/draft");
fs.mkdirSync(dir, { recursive: true });
const script = JSON.parse(fs.readFileSync(path.join(root, "src/script.json"), "utf8"));

execFileSync("python3", [path.join(root, "scripts/score.py")], { stdio: "inherit" });
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const browserExecutable = process.env.FILM_CHROME || null;
const chromiumOptions = { gl: process.env.FILM_GL || "angle" };   // "angle" renders WebGL in software when there is no GPU

for (const { id } of script.scenes) {
  const file = path.join(dir, `${id}.mp4`);
  const want = arg("all") || (only ? only.includes(id) : !fs.existsSync(file));
  if (!want) continue;
  const composition = await selectComposition({ serveUrl, id: `S-${id}`, inputProps: { id }, browserExecutable, chromiumOptions });
  const t0 = Date.now();
  await renderMedia({
    composition, serveUrl, codec: "h264", crf: 18, scale, muted: true, inputProps: { id }, browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000,
    outputLocation: file + ".part.mp4", concurrency: Number(process.env.FILM_CONCURRENCY || 2), imageFormat: "jpeg", jpegQuality: 92,
  });
  fs.renameSync(file + ".part.mp4", file);
  console.log(`scene ${id}: ${composition.durationInFrames} frames in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}

// join the scenes in film order, then the sound (scripts/score.py already mixes it to about -15 LUFS)
const list = path.join(dir, "list.txt");
fs.writeFileSync(list, script.scenes.map(({ id }) => `file '${id}.mp4'`).join("\n") + "\n");
const joined = path.join(dir, "joined.mp4");
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined], { stdio: "inherit" });
const name = scale === 1 ? "stowaway-film.mp4" : "stowaway-draft.mp4";
const final = path.join(root, "out", name);
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", joined, "-i", path.join(root, "public/mix.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
  "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", final + ".part.mp4"], { stdio: "inherit" });
fs.renameSync(final + ".part.mp4", final);
console.log("film:", final);
