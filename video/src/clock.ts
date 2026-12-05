// Every element leaves before the cut, so a scene change reads as one movement, not a jump.
import type React from "react";
import { createContext, useContext } from "react";
import { useCurrentFrame } from "remotion";
import { exit, prog } from "./lib";
import type { Into } from "./script";
import { FPS } from "./theme";

/** How long the scene is and how it ends, for the elements that leave before the cut. */
export const SceneClock = createContext<{ frames: number; next: Into | "end" }>({ frames: 1e9, next: "cut" });

/** 0 while an element is on screen, rising to 1 as it leaves at the end of the scene. `order` staggers the
 *  exits (0 leaves first). The last scene doesn't use it: the end card holds and fades. */
export const useExit = (order = 0) => {
  const frame = useCurrentFrame();
  const { frames, next } = useContext(SceneClock);
  if (next === "end") return 0;
  const end = frames / FPS;
  return prog(frame, end - 0.5 + Math.min(order, 4) * 0.04, 0.34, exit);
};
/** The styles for leaving: a short rise, a fade and a little blur, the way the headlines leave. */
export const leaving = (o: number): React.CSSProperties =>
  o > 0 ? { opacity: 1 - o, transform: `translateY(${-o * 22}px)`, filter: `blur(${o * 8}px)` } : {};

