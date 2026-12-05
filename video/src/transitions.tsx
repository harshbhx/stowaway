// Scene changes. Most are hard cuts on a word. Where a chapter starts, the light dips: the scene before
// sinks to black and the new one comes up from it. Each scene is rendered on its own file, so both halves
// of a dip meet at black and the files join without a seam.
import { useCurrentFrame } from "remotion";
import { clamp01 } from "./lib";
import type { Into } from "./script";

export const DIP_IN = 13, DIP_OUT = 9; // frames
const ease = (x: number) => x * x * (3 - 2 * x);
/** How much of the scene's light is up at this frame (1 = all of it). */
export const useLight = (frames: number, into: Into, next: Into | "end") => {
  const f = useCurrentFrame();
  const a = into === "dip" ? clamp01((f + 1) / DIP_IN) : 1;
  const b = next === "dip" ? clamp01((frames - 1 - f) / DIP_OUT) : next === "end" ? clamp01((frames - 1 - f) / 24) : 1;
  return ease(a) * ease(b);
};
