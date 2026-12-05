// The end card: the name, the promise, where to go, and what it is not. Held, then a fade.
import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { prog } from "../lib";
import type { SceneScript } from "../script";
import { C, F } from "../theme";
import { World } from "../kit";

export const Close: React.FC<{ s: SceneScript }> = () => {
  const frame = useCurrentFrame();
  const a = prog(frame, 0.1, 0.9), b = prog(frame, 0.8, 0.8), c = prog(frame, 1.6, 0.8);
  return (
    <>
      <World x={0} y={560} view={[15, 10, 1.05]} at={-1} dots={0.16} points={0.22} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 230, display: "flex", justifyContent: "center", clipPath: `inset(-10% ${(1 - a) * 100}% -10% 0)` }}>
        <Img src={staticFile("img/lockup-dark.svg")} style={{ height: 136 }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 430, textAlign: "center", fontFamily: F.sans, fontSize: 60, fontWeight: 500, color: C.muted, letterSpacing: "-0.015em", opacity: b }}>Know what&apos;s coming on the next ship.</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 560, textAlign: "center", fontFamily: F.mono, fontSize: 44, color: C.ink, opacity: b }}>stowaway.byharsh.cv</div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 624, textAlign: "center", fontFamily: F.mono, fontSize: 28, color: C.subtle, opacity: b }}>github.com/harshbhx/stowaway</div>
      <div style={{ position: "absolute", left: 300, right: 300, top: 760, textAlign: "center", fontFamily: F.sans, fontSize: 25, lineHeight: 1.5, color: C.subtle, opacity: c }}>
        It ranks what is likely to be recorded next, not what will cause harm. Most picks miss, and the site shows them.<br />
        Built with Relate by Neo4j for the Relate hackathon; not endorsed by Neo4j.
      </div>
    </>
  );
};
