// The narration, scene by scene: one source for the voice (scripts/voice.py), the captions and each scene's length.
import data from "./script.json";
import { fill } from "./research";

export type SceneId = "hook" | "title" | "problem" | "graph" | "overview" | "reveal" | "ask" | "claude" | "relate" | "built" | "try" | "close";

/** How a scene arrives. cut: a hard cut, on the word. dip: down to black and up again, where a chapter starts. */
export type Into = "cut" | "dip";

export interface SceneScript {
  id: SceneId;
  /** Narration, one caption per entry. */
  vo: string[];
  /** Seconds the pictures need even with no narration. */
  min: number;
  into: Into;
}

export const SCRIPT = (data.scenes as SceneScript[]).map((s) => ({ ...s, vo: s.vo.map(fill) }));
export const byId = (id: SceneId) => SCRIPT.find((s) => s.id === id)!;
