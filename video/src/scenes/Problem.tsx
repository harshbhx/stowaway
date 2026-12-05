// Why it matters: what invasions cost, and how few species anyone can watch for.
import React, { useLayoutEffect, useRef } from "react";
import { useCurrentFrame } from "remotion";
import { at, back, cue, prog } from "../lib";
import type { SceneScript } from "../script";
import { C, F, FPS } from "../theme";
import { Count, Leave, Tag, Text } from "../ui";
import { RESEARCH } from "../research";

// 37,000 dots, one per alien species introduced worldwide (IPBES 2023), and the 20 a watch list holds
const COLS = 370, ROWS = 100, GAP = 4.4;
const PICKS = (() => { let x = 11; const out: number[] = []; while (out.length < 20) { x = (x * 1103515245 + 12345) % 2147483648; const k = x % (COLS * ROWS); if (!out.includes(k)) out.push(k); } return out; })();

const Field: React.FC<{ show: number; pick: number }> = ({ show, pick }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    const n = Math.round(COLS * ROWS * show);
    g.fillStyle = C.line2;
    for (let i = 0; i < n; i++) g.fillRect((i % COLS) * GAP, Math.floor(i / COLS) * GAP, 2.2, 2.2);
    if (pick > 0) {
      for (const [j, k] of PICKS.entries()) {
        const p = Math.min(1, Math.max(0, pick * 20 - j * 0.6));
        if (p <= 0) continue;
        g.fillStyle = C.accentHi;
        g.beginPath(); g.arc((k % COLS) * GAP + 1.1, Math.floor(k / COLS) * GAP + 1.1, 6 * p, 0, Math.PI * 2); g.fill();
      }
    }
  }, [show, pick]);
  return <canvas ref={ref} width={COLS * GAP} height={ROWS * GAP} style={{ position: "absolute", left: (1920 - COLS * GAP) / 2, top: 470 }} />;
};

export const Problem: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  // the number counts up while the sentence builds and lands as it is said, about 2 s in (a share of the
  // line's characters would land late, since digits take long to say)
  const money = cue(s, 0) + 2.0;
  const two = cue(s, 1);
  const away = prog(frame, two - 0.3, 0.6);
  return (
    <>
      <Leave order={0} style={{ opacity: 1 - away }}>
        <div style={{ position: "absolute", left: 128, top: 200, opacity: prog(frame, cue(s, 0), 0.4), fontFamily: F.sans, fontWeight: 600, fontSize: 210, letterSpacing: "-0.035em", color: C.ink, lineHeight: 1 }}>
          <Count at={cue(s, 0) + 0.1} to={RESEARCH.cost.usdBillions} dur={money - cue(s, 0) - 0.1} prefix="$" sep={false} /><span style={{ fontSize: 120, color: C.muted }}> billion</span>
        </div>
        <Text at={money + 0.4} x={136} y={440} size={40} color={C.muted}>a year, in {RESEARCH.cost.year}: what invasive species cost the world</Text>
        <Tag at={money + 1.0} x={136} y={520}>Source: {RESEARCH.cost.source}</Tag>
      </Leave>
      {t > two - 0.4 ? (
        <>
          <Text at={two} x={128} y={180} size={84} color={C.ink} weight={600} style={{ letterSpacing: "-0.025em" }}>Watch for 20.</Text>
          <Text at={two + 0.5} x={128} y={290} size={84} color={C.subtle} weight={600} style={{ letterSpacing: "-0.025em" }}>Out of {RESEARCH.aliens.count.toLocaleString("en-US")}.</Text>
          <Field show={prog(frame, two - 0.2, 1.4)} pick={prog(frame, two + 1.2, 1.6, back)} />
          <Tag at={two + 0.9} x={(1920 - COLS * GAP) / 2} y={928}>One dot per alien species introduced worldwide: more than {RESEARCH.aliens.count.toLocaleString("en-US")} ({RESEARCH.aliens.source}). In lavender, a watch list of 20</Tag>
        </>
      ) : null}
    </>
  );
};
