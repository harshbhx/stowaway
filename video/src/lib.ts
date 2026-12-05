import { Easing, interpolate } from "remotion";
import { FPS } from "./theme";
import { SCRIPT, type SceneScript } from "./script";
import voice from "./voice.json";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** Entrances decelerate into rest; exits accelerate away; moves that stay on screen are symmetric. */
export const out = Easing.bezier(0.16, 1, 0.3, 1);
export const exit = Easing.bezier(0.7, 0, 0.84, 0);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
/** A small overshoot for marks that land (dots, nodes). Never for words. */
export const back = Easing.bezier(0.34, 1.56, 0.64, 1);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** 0 to 1 between two moments (seconds), eased. */
export const prog = (frame: number, from: number, dur: number, easing = out) =>
  interpolate(frame, [from * FPS, (from + dur) * FPS], [0, 1], { ...clamp, easing });
export const fade = (frame: number, at: number, dur = 0.5) => ({ opacity: prog(frame, at, dur, Easing.out(Easing.quad)) });

// --- timing: each scene lasts as long as its narration, never less than its pictures need ---
export const LEAD = 0.3, GAP = 0.22, PAD = 0.45; // scripts/voice.py and scripts/score.py use the same numbers
const WPS = 2.7; // words a second, used for a line that has no voice yet

type Voice = Record<string, { lines: number[] } | undefined>;
const real = (id: string) => (voice as Voice)[id]?.lines;

export const lineTimes = (s: SceneScript): { text: string; from: number; to: number }[] => {
  const spoken = real(s.id);
  let t = LEAD;
  return s.vo.map((text, i) => {
    const d = spoken?.[i] ?? text.split(/\s+/).length / WPS;
    const row = { text, from: t, to: t + d };
    t += d + GAP;
    return row;
  });
};
export const voSeconds = (s: SceneScript) => { const l = lineTimes(s); return l[l.length - 1].to; };
export const sceneFrames = (s: SceneScript) => Math.ceil(Math.max(s.min, voSeconds(s) + PAD) * FPS);
export const TOTAL = SCRIPT.reduce((n, s) => n + sceneFrames(s), 0);
export const starts = SCRIPT.map((_, i) => SCRIPT.slice(0, i).reduce((n, s) => n + sceneFrames(s), 0));
/** The second a narration line starts: scenes cue their pictures to the words. */
export const cue = (s: SceneScript, line: number) => lineTimes(s)[Math.min(line, s.vo.length - 1)].from;
/** A fraction of the way through a narration line (0 = its first word, 1 = its last). */
export const within = (s: SceneScript, line: number, f: number) => {
  const l = lineTimes(s)[Math.min(line, s.vo.length - 1)];
  return l.from + (l.to - l.from) * f;
};
/** The rough second a phrase is spoken inside a line, by its share of the line's characters. */
export const at = (s: SceneScript, line: number, phrase: string) => {
  const l = lineTimes(s)[line];
  const i = Math.max(0, l.text.indexOf(phrase));
  return l.from + (l.to - l.from) * (i / l.text.length);
};
