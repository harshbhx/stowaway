// The animated mark. Its layers and keyframes are generated from brand/ (see scripts/sync-brand.mjs), so
// the site plays the same six-second loop as the animated SVG and the GIF: the stowaway looks around, ducks
// from the scanner, the beam shows it anyway, and it peeks back out.
import { useState } from "react";
import { MARK_LAYERS } from "./mark.generated";

type Play = "off" | "once" | "loop";

export function Mark({ size = 28, play = "off", label }: { size?: number; play?: Play; label?: string }) {
  return (
    <span className="mark" data-play={play} style={{ width: size, height: Math.round(size * 0.925) }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <svg viewBox="20 26 160 148" focusable="false" dangerouslySetInnerHTML={{ __html: MARK_LAYERS }} />
    </span>
  );
}

/** The mark in the top bar: plays once when the page opens, and again when the pointer comes back to it. */
export function BrandMark({ size = 34 }: { size?: number }) {
  const [run, setRun] = useState(0);
  return (
    <span style={{ display: "inline-flex" }} onMouseEnter={() => setRun((r) => r + 1)}>
      <Mark key={run} size={size} play="once" />
    </span>
  );
}
