// Try it: the real start page, with the address big enough to read.
import React from "react";
import { useCurrentFrame } from "remotion";
import { cue, prog } from "../lib";
import { placement, Screen } from "../kit";
import type { SceneScript } from "../script";
import { C, F } from "../theme";
import { Leave } from "../ui";

export const Try: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, cue(s, 0) + 0.4, 0.7);
  return (
    <>
      <Screen {...placement(s)} url="stowaway.byharsh.cv" label="The real site" at={0} x={330} y={36} w={1260}
        shots={[[0, 720, 420, 1.06], [6, 720, 430, 1.1]]} />
      <Leave order={0}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 880, textAlign: "center", fontFamily: F.mono, fontSize: 76, color: C.ink, letterSpacing: "-0.02em", opacity: p, transform: `translateY(${(1 - p) * 16}px)` }}>stowaway.byharsh.cv</div>
      </Leave>
    </>
  );
};
