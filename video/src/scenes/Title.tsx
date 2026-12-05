// The name, what it does in one line, and the size of what it learns from.
import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { cue, prog } from "../lib";
import { World } from "../kit";
import type { SceneScript } from "../script";
import { C, F, FPS } from "../theme";
import { Count, Leave, Line } from "../ui";
import { RESEARCH } from "../research";

export const Title: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const logo = prog(frame, cue(s, 0), 0.9);
  const nums = cue(s, 1) + 1.6;
  return (
    <>
      <World x={-60 + t * 6} y={600} view={[20, 8, 1.06]} at={-1} dots={0.22} points={0.3} />
      <Leave order={0}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 250, display: "flex", justifyContent: "center", clipPath: `inset(-10% ${(1 - logo) * 100}% -10% 0)` }}>
          <Img src={staticFile("img/lockup-dark.svg")} style={{ height: 150 }} />
        </div>
      </Leave>
      <Line text="What could reach your country next, and why." from={cue(s, 1)} x={160} y={490} w={1600} size={64} align="center" weight={500} color={C.muted} />
      <Leave order={2}>
        <div style={{ position: "absolute", left: 0, right: 0, top: 690, display: "flex", justifyContent: "center", gap: 120, fontFamily: F.sans, opacity: prog(frame, nums, 0.6) }}>
          {[
            [<Count key="r" at={nums} to={RESEARCH.records} />, "first records"],
            [<Count key="p" at={nums + 0.15} to={RESEARCH.places} />, "places"],
            ["1", "Relate graph"],
          ].map(([n, l], i) => (
            <div key={i} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 76, fontWeight: 600, color: C.ink, letterSpacing: "-0.02em" }}>{n}</div>
              <div style={{ fontSize: 28, color: C.subtle, marginTop: 4 }}>{l}</div>
            </div>
          ))}
        </div>
      </Leave>
    </>
  );
};
