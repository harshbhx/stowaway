// Claude with the visitor's own key: provider, model and where the key goes, on the real Ask page.
// The film shows where the key goes; no key is typed or used in this shot.
import React from "react";
import { useCurrentFrame } from "remotion";
import { cue, prog } from "../lib";
import { placement, Screen } from "../kit";
import type { SceneScript } from "../script";
import { C, F } from "../theme";
import { Leave, Tag } from "../ui";

const FACTS: [string, string][] = [
  ["Provider", "Anthropic"],
  ["Model", "Claude Sonnet 5.5 (claude-sonnet-5-5), or Haiku or Opus"],
  ["Your key", "Ask page, side panel: Anthropic API key. It goes from your browser to api.anthropic.com only"],
];

export const Claude: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame();
  return (
    <>
      <Screen {...placement(s)} url="stowaway.byharsh.cv/ask" label="The real site" at={0} x={700} y={120} w={1120}
        shots={[[0, 720, 450, 1], [1.4, 720, 450, 1], [2.4, 1180, 300, 2.0], [cue(s, 1), 1200, 330, 2.1]]} />
      <Leave order={0}>
        {FACTS.map(([k, v], i) => {
          const p = prog(frame, 0.5 + i * (i === 2 ? 1.9 : 1.0) + (i === 2 ? cue(s, 1) - 2.4 : 0), 0.6);
          return (
            <div key={k} style={{ position: "absolute", left: 128, top: 200 + i * 190, width: 500, opacity: p, transform: `translateY(${(1 - p) * 14}px)`, fontFamily: F.sans }}>
              <div style={{ fontSize: 24, color: C.subtle }}>{k}</div>
              <div style={{ fontSize: 34, lineHeight: 1.3, color: C.ink, fontWeight: 500, marginTop: 6 }}>{v}</div>
            </div>
          );
        })}
      </Leave>
      <Tag at={1.0} x={704} y={78}>Where your key goes. No key is typed in this shot</Tag>
    </>
  );
};
