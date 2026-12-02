// WCAG 2.2 contrast for the theme's colour pairs, resolved from the built theme in both modes.
type Rgba = [number, number, number, number];
export type Mode = "light" | "dark";

function hex(h: string): Rgba {
  const s = h.replace("#", "");
  const full = s.length === 3 ? [...s].map((c) => c + c).join("") : s;
  const n = (i: number) => parseInt(full.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), full.length === 8 ? n(6) / 255 : 1];
}

/** Resolve a token to an RGBA colour in one mode, following var() references. */
export function resolve(tokens: Record<string, string>, name: string, mode: Mode, depth = 0): Rgba {
  let v = tokens[name];
  if (v === undefined || depth > 8) throw new Error(`unknown token ${name}`);
  const ld = /^light-dark\((.+),\s*(.+)\)$/.exec(v.trim());
  if (ld) v = (mode === "light" ? ld[1] : ld[2]).trim();
  const ref = /^var\((--[a-z0-9-]+)\)$/.exec(v);
  if (ref) return resolve(tokens, ref[1], mode, depth + 1);
  if (!v.startsWith("#")) throw new Error(`${name}: cannot read "${v}"`);
  return hex(v);
}

const over = (top: Rgba, under: Rgba): Rgba => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1) as Rgba;
const lum = ([r, g, b]: Rgba) => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/** Contrast of `fg` on a stack of backgrounds (last is the page). Translucent layers are flattened first. */
export function contrast(tokens: Record<string, string>, fg: string, bgs: string[], mode: Mode): number {
  let bg = resolve(tokens, bgs[bgs.length - 1], mode);
  for (let i = bgs.length - 2; i >= 0; i--) bg = over(resolve(tokens, bgs[i], mode), bg);
  const a = lum(over(resolve(tokens, fg, mode), bg));
  const b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const BODY = "--color-background-body";
const CARD = "--color-background-card";
/** Every pair the interface relies on: [what it is, foreground, background stack, minimum ratio]. */
export const PAIRS: [string, string, string[], number][] = [
  ["Text on the page", "--color-text-primary", [BODY], 4.5],
  ["Text on a card", "--color-text-primary", [CARD], 4.5],
  ["Secondary text on the page", "--color-text-secondary", [BODY], 4.5],
  ["Secondary text on a card", "--color-text-secondary", [CARD], 4.5],
  ["Secondary text on a muted card", "--color-text-secondary", ["--color-background-muted", BODY], 4.5],
  ["Accent text and stamps on the page", "--color-text-accent", [BODY], 4.5],
  ["Accent text and stamps on a card", "--color-text-accent", [CARD], 4.5],
  ["Accent text on a muted card", "--color-text-accent", ["--color-background-muted", BODY], 4.5],
  ["Text on a muted card", "--color-text-primary", ["--color-background-muted", BODY], 4.5],
  ["Label on the primary button", "--color-on-accent", ["--color-accent"], 4.5],
  ["Primary button against the page", "--color-accent", [BODY], 3],
  ["Focus ring against the page", "--color-accent", [BODY], 3],
  ["Focus ring against a card", "--color-accent", [CARD], 3],
  ["Emphasised border on a card", "--color-border-emphasized", [CARD], 3],
  ["Graph bar (tide) on a card", "--color-icon-green", [CARD], 3],
  ["Neighbour bar (amber) on a card", "--color-icon-yellow", [CARD], 3],
  ["Size-rule bar on a card", "--color-text-secondary", [CARD], 3],
  ["Success text on its tint", "--color-on-success-muted", ["--color-success-muted", CARD], 4.5],
  ["Warning text on its tint", "--color-on-warning-muted", ["--color-warning-muted", CARD], 4.5],
  ["Info text on its tint", "--color-on-info-muted", ["--color-info-muted", CARD], 4.5],
  ["Label on a success badge", "--color-on-success", ["--color-success"], 4.5],
  ["Label on a warning badge", "--color-on-warning", ["--color-warning"], 4.5],
];
