// Night watch: the same colours and type as stowaway.byharsh.cv (brand/tokens.json, DESIGN.md).
// Colour roles never mix: lavender is the forecast and the action, green means it arrived or passed,
// orange marks a species in the graph (as the site's graph drawing does), ink is for words.
export const C = {
  canvas: "#010102",
  s1: "#0F1011",
  s2: "#141516",
  s3: "#18191A",
  line: "#23252A",
  line2: "#34343A",
  ink: "#F7F8F8",
  muted: "#D0D6E0",
  subtle: "#8A8F98",
  tertiary: "#62666D",
  accent: "#5E6AD2",
  accentHi: "#828FFF",
  arrived: "#4CC38A",
  caution: "#F2C94C",
  species: "#F2994A",
} as const;

export const F = {
  sans: "Inter, system-ui, sans-serif",
  mono: "'Geist Mono', ui-monospace, monospace",
} as const;

export const W = 1920;
export const H = 1080;
export const FPS = 30;
export const M = 128; // page margin
