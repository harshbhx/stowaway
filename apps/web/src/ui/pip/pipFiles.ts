// Pip's static files (brand/pip/), shared by the export script and the test that keeps them in step.
// Outside the site there is no page colour to follow, so the marks beside Pip take a mid grey that
// reads on black and on white.
import { PIP_MOODS, pipSvg } from "./pipSvg.ts";

export function pipFiles(): [string, string][] {
  const fixed = (s: string) => s.replace(/var\(--pip-ink, #[0-9A-Fa-f]{6}\)/g, "#8A8F98") + "\n";
  return [
    ...PIP_MOODS.map((m) => [`pip-${m}.svg`, fixed(pipSvg({ mood: m }))] as [string, string]),
    ...PIP_MOODS.map((m) => [`pip-crate-${m}.svg`, fixed(pipSvg({ mood: m, crate: true }))] as [string, string]),
  ];
}
