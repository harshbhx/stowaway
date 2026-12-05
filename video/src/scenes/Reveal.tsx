// It grades itself: Reveal on Spain's 2000 list, the pooled pre-registered result, and the misses.
import React from "react";
import { useCurrentFrame } from "remotion";
import { at, cue, prog } from "../lib";
import { placement, Screen } from "../kit";
import type { SceneScript } from "../script";
import { C, F, FPS } from "../theme";
import { Leave, Tag } from "../ui";
import { RATIO, RESEARCH } from "../research";

export const Reveal: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const two = cue(s, 1), three = cue(s, 2);
  const stat = prog(frame, at(s, 1, "caught"), 0.7), gone = prog(frame, three - 0.5, 0.5);
  const r = RESEARCH.backtest.rows.find((x) => x.asOf === 2000)!;
  return (
    <>
      <Screen {...placement(s)} url="stowaway.byharsh.cv/watch?place=80&year=2000&group=insects" label="The real site: Spain, insects, as of 2000" at={0}
        shots={[
          [0, 720, 450, 1],
          [three - 0.4, 720, 450, 1],
          [three + 0.6, 600, 560, 1.5],
        ]} />
      {t > two && gone < 1 ? (
        <Leave order={0} style={{ opacity: stat * (1 - gone) }}>
          <div style={{ position: "absolute", right: 150, top: 190, width: 500, padding: "30px 36px", borderRadius: 16, background: "rgba(15,16,17,.94)", boxShadow: `0 0 0 1px ${C.line2}, 0 30px 80px rgba(0,0,0,.6)`, fontFamily: F.sans }}>
            <div style={{ fontSize: 140, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1, color: C.arrived, fontVariantNumeric: "tabular-nums" }}>{RATIO.y2000.toFixed(1)}×</div>
            <div style={{ fontSize: 30, lineHeight: 1.35, color: C.ink, marginTop: 14 }}>as many real arrivals in the top 100 as ranking by how widespread a species is</div>
            <div style={{ display: "flex", gap: 28, marginTop: 24, fontSize: 24, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
              <span>Graph {r.graph}</span><span>Widespread {r.size}</span><span>Neighbours {r.neighbour}</span>
            </div>
            <div style={{ fontSize: 20, color: C.subtle, marginTop: 6 }}>hits per 100, 30 places, records up to 2000</div>
          </div>
          <Tag at={at(s, 1, "caught") + 0.5} right={170} y={680}>Pre-registered: {RESEARCH.backtest.registered}</Tag>
        </Leave>
      ) : null}
    </>
  );
};
