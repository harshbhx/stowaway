// Pip, STOWAWAY's guide: a small beetle that crossed the world hidden in cargo, the way most of the
// species on a watch list did. Drawn here as one SVG string so the site (Pip.tsx), the docs and the
// brand kit (scripts/pip-export.mjs) all show the same character. Pure and tested (pipSvg.test.ts).
//
// Moods follow what the page is doing: idle by default, thinking while Relate or the agent works,
// searching on loading screens, happy when something worked, curious on empty pages, concerned on
// errors (calm, never alarmed). Pip never carries a number or a warning itself; the page's own text does.

export type PipMood = "idle" | "happy" | "thinking" | "searching" | "curious" | "concerned";
export const PIP_MOODS: PipMood[] = ["idle", "happy", "thinking", "searching", "curious", "concerned"];

export interface PipOptions {
  mood?: PipMood;
  /** peek out of a cargo crate (the start page and the docs) */
  crate?: boolean;
  /** an id prefix, so several Pips on one page don't share ids */
  id?: string;
}

/** Pip's own colours. They stay the same in both themes: the slate head reads on black and on white. */
export const PIP = {
  shell: "#F2994A", // the insects label colour: Pip is an insect
  shellDark: "#C8722B",
  shellLight: "#F7B57A",
  head: "#454B57",
  headRim: "#5A6170",
  leg: "#3A3F4B",
  eye: "#FFFFFF",
  pupil: "#0F1011",
  cheek: "#E8836B",
  mouth: "#0F1011",
  crate: "#8A6542",
  crateDark: "#6B4D31",
  crateLight: "#A47C55",
  ink: "#D0D6E0",
} as const;

const f = (n: number) => +n.toFixed(2);
// Marks drawn beside Pip (thinking dots, the question mark, worried brows, the lens) follow the page's
// text colour through --pip-ink, so they read in both themes; static copies fall back to the light ink.
const INK_FILL = `style="fill:var(--pip-ink, ${PIP.ink})"`;
const INK_STROKE = `style="stroke:var(--pip-ink, ${PIP.ink})"`;

function eyes(mood: PipMood): string {
  const L = 49.5, R = 70.5, Y = 47;
  if (mood === "happy") {
    // closed, smiling eyes
    const arc = (x: number) => `<path d="M${x - 6} ${Y + 2} Q${x} ${Y - 5} ${x + 6} ${Y + 2}" fill="none" stroke="${PIP.eye}" stroke-width="2.6" stroke-linecap="round"/>`;
    return `<g class="pip-eyes">${arc(L)}${arc(R)}</g>`;
  }
  // where the pupils rest before the pointer moves them
  const rest = mood === "thinking" ? [1.5, -3] : mood === "searching" ? [0, 1.5] : mood === "curious" ? [2, -1] : [0, 0];
  const one = (x: number) =>
    `<g class="pip-eye"><ellipse cx="${x}" cy="${Y}" rx="8" ry="9" fill="${PIP.eye}"/>` +
    `<g class="pip-pupil"><circle cx="${f(x + rest[0])}" cy="${f(Y + rest[1])}" r="4.3" fill="${PIP.pupil}"/>` +
    `<circle cx="${f(x + rest[0] + 1.5)}" cy="${f(Y + rest[1] - 1.6)}" r="1.3" fill="${PIP.eye}"/></g></g>`;
  const brows =
    mood === "concerned"
      ? // worried, not cross: the inner ends rise
        `<path d="M42 37.5 L55 34" ${INK_STROKE} stroke-width="2.2" stroke-linecap="round"/><path d="M78 37.5 L65 34" ${INK_STROKE} stroke-width="2.2" stroke-linecap="round"/>`
      : "";
  return `<g class="pip-eyes">${one(L)}${one(R)}</g>${brows}`;
}

function mouth(mood: PipMood): string {
  switch (mood) {
    case "happy":
      return `<path d="M53 58 Q60 66 67 58 Z" fill="${PIP.mouth}"/>`;
    case "concerned":
      return `<path d="M54.5 61 Q60 58.5 65.5 61" fill="none" stroke="${PIP.mouth}" stroke-width="2.2" stroke-linecap="round"/>`;
    case "thinking":
      return `<path d="M56 60.5 L63 59.5" stroke="${PIP.mouth}" stroke-width="2.2" stroke-linecap="round"/>`;
    case "curious":
      return `<ellipse cx="61" cy="60.5" rx="2.6" ry="3" fill="${PIP.mouth}"/>`;
    default:
      return `<path d="M54 58.5 Q60 63.5 66 58.5" fill="none" stroke="${PIP.mouth}" stroke-width="2.2" stroke-linecap="round"/>`;
  }
}

function antennae(mood: PipMood): string {
  // the right antenna bends when Pip is curious
  const left = `M52 27 C48 17 41 12 35 11`;
  const right = mood === "curious" ? `M68 27 C73 21 80 21 84 25` : `M68 27 C72 17 79 12 85 11`;
  const tipR = mood === "curious" ? [84, 25] : [85, 11];
  return (
    `<g class="pip-antennae" fill="none" stroke="${PIP.head}" stroke-width="2.6" stroke-linecap="round">` +
    `<path class="pip-antenna-l" d="${left}"/><path class="pip-antenna-r" d="${right}"/></g>` +
    `<circle cx="35" cy="11" r="3.4" fill="${PIP.shell}"/><circle cx="${tipR[0]}" cy="${tipR[1]}" r="3.4" fill="${PIP.shell}"/>`
  );
}

function body(): string {
  const legs = [
    [34, 76, 24, 82], [32, 88, 21, 94], [36, 99, 27, 107],
    [86, 76, 96, 82], [88, 88, 99, 94], [84, 99, 93, 107],
  ]
    .map(([a, b, c, d]) => `<path d="M${a} ${b} L${c} ${d}" stroke="${PIP.leg}" stroke-width="3" stroke-linecap="round"/>`)
    .join("");
  return (
    `<g class="pip-legs">${legs}</g>` +
    `<g class="pip-shell">` +
    `<ellipse cx="60" cy="86" rx="28" ry="26" fill="${PIP.shell}"/>` +
    // the wing cases' seam and a soft top light (one tone, no gradient)
    `<path d="M60 63 L60 111" stroke="${PIP.shellDark}" stroke-width="2"/>` +
    `<path d="M40 72 Q48 64 57 64" fill="none" stroke="${PIP.shellLight}" stroke-width="3" stroke-linecap="round"/>` +
    `<circle cx="47" cy="85" r="4" fill="${PIP.shellDark}"/><circle cx="73" cy="85" r="4" fill="${PIP.shellDark}"/>` +
    `<circle cx="51" cy="99" r="3" fill="${PIP.shellDark}"/><circle cx="69" cy="99" r="3" fill="${PIP.shellDark}"/>` +
    `</g>`
  );
}

function head(mood: PipMood): string {
  return (
    `<circle cx="60" cy="48" r="23" fill="${PIP.head}"/>` +
    `<path d="M41 40 Q47 28 60 26" fill="none" stroke="${PIP.headRim}" stroke-width="2.4" stroke-linecap="round"/>` +
    `<ellipse cx="42.5" cy="57.5" rx="4" ry="2.6" fill="${PIP.cheek}" opacity="0.7"/>` +
    `<ellipse cx="77.5" cy="57.5" rx="4" ry="2.6" fill="${PIP.cheek}" opacity="0.7"/>` +
    eyes(mood) +
    mouth(mood)
  );
}

function extras(mood: PipMood): string {
  switch (mood) {
    case "thinking":
      return `<g class="pip-dots" ${INK_FILL}><circle cx="92" cy="40" r="2.2"/><circle cx="99" cy="33" r="2.8"/><circle cx="107" cy="24" r="3.4"/></g>`;
    case "curious":
      return `<path d="M96 30 Q96 23 102 23 Q108 23 108 29 Q108 33 102 35 L102 39" fill="none" ${INK_STROKE} stroke-width="2.6" stroke-linecap="round"/><circle cx="102" cy="45" r="1.8" ${INK_FILL}/>`;
    case "searching":
      // a magnifying glass held up beside the face
      return (
        `<g class="pip-lens"><path d="M98 76 L109 89" stroke="${PIP.crateDark}" stroke-width="5" stroke-linecap="round"/>` +
        `<circle cx="91" cy="67" r="12" fill="${PIP.eye}" fill-opacity="0.16" ${INK_STROKE} stroke-width="3"/>` +
        `<path d="M85 62 Q88 58 92 58" fill="none" stroke="${PIP.eye}" stroke-width="2" stroke-linecap="round" opacity="0.8"/></g>`
      );
    default:
      return "";
  }
}

function crate(): string {
  // a cargo crate Pip peeks out of: planks, corner battens and a this-way-up mark (no letters)
  const planks = [86, 98].map((y) => `<path d="M18 ${y} L102 ${y}" stroke="${PIP.crateDark}" stroke-width="1.6"/>`).join("");
  const arrow = (x: number) => `<path d="M${x} 104 L${x} 93 M${x - 4} 97 L${x} 92.5 L${x + 4} 97" fill="none" stroke="${PIP.crateLight}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
  return (
    `<g class="pip-crate"><rect x="16" y="74" width="88" height="42" rx="3" fill="${PIP.crate}"/>` +
    planks +
    `<rect x="16" y="74" width="9" height="42" rx="2" fill="${PIP.crateDark}"/><rect x="95" y="74" width="9" height="42" rx="2" fill="${PIP.crateDark}"/>` +
    `<rect x="16" y="72" width="88" height="6" rx="2" fill="${PIP.crateLight}"/>` +
    arrow(50) + arrow(70) +
    // two front feet gripping the crate's edge
    `<path d="M44 73 L40 79 M76 73 L80 79" stroke="${PIP.leg}" stroke-width="3" stroke-linecap="round"/></g>`
  );
}

/** Pip as an SVG string. Decorative: the page says in words whatever Pip stands for. */
export function pipSvg(opts: PipOptions = {}): string {
  const mood = opts.mood ?? "idle";
  if (!PIP_MOODS.includes(mood)) throw new Error(`Pip has no mood called ${mood}`);
  const parts = opts.crate
    ? // in the crate only the head, the antennae and the top of the shell show
      `<ellipse cx="60" cy="74" rx="26" ry="10" fill="${PIP.shell}"/>` + antennae(mood) + head(mood) + extras(mood) + crate()
    : body() + antennae(mood) + head(mood) + extras(mood);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" class="pip-svg" data-mood="${mood}" focusable="false" aria-hidden="true">${parts}</svg>`;
}
