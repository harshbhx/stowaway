// Stills for checking: node scripts/stills.mjs hook:200 title:90 ...  (scene:frame within the scene)
// The YouTube thumbnail:  node scripts/stills.mjs thumb               (out/thumbnail.png, 1280 x 720)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const browserExecutable = process.env.FILM_CHROME || null;
const chromiumOptions = { gl: process.env.FILM_GL || "angle" };   // "angle" renders WebGL in software when there is no GPU
for (const arg of process.argv.slice(2)) {
  if (arg === "thumb") {
    const composition = await selectComposition({ serveUrl, id: "Thumb", browserExecutable, chromiumOptions });
    await renderStill({ composition, serveUrl, output: path.join(root, "out/thumbnail.png"), scale: 2 / 3, browserExecutable, chromiumOptions, imageFormat: "png" });
    console.log("thumbnail");
    continue;
  }
  const [id, f] = arg.split(":");
  const composition = await selectComposition({ serveUrl, id: `S-${id}`, inputProps: { id }, browserExecutable, chromiumOptions });
  const frame = Math.min(Number(f), composition.durationInFrames - 1);
  await renderStill({ composition, serveUrl, output: path.join(root, `out/st-${id}-${frame}.jpg`), frame, inputProps: { id }, browserExecutable, chromiumOptions, imageFormat: "jpeg", jpegQuality: 90 });
  console.log("still", id, frame);
}
