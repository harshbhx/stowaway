// The checks: the test counts, and the one command that re-runs the published result (its real output).
import React from "react";
import { useCurrentFrame } from "remotion";
import { cue, prog } from "../lib";
import type { SceneScript } from "../script";
import { C, F } from "../theme";
import { Count, Leave, Tag } from "../ui";
import { RESEARCH, TESTS } from "../research";
import verify from "../data/verify.json";

export const Built: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame();
  const a = cue(s, 0);
  const parts: [number, string][] = [[RESEARCH.tests.pipeline, "pipeline"], [RESEARCH.tests.unit, "unit"], [RESEARCH.tests.browser, "in a real browser, with axe"]];
  const lines = verify.lines as string[];
  return (
    <>
      <Leave order={0}>
        <div style={{ position: "absolute", left: 128, top: 170, fontFamily: F.sans }}>
          <div style={{ fontSize: 180, fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1, color: C.ink }}><Count at={a} to={TESTS} dur={1.1} /></div>
          <div style={{ fontSize: 40, color: C.muted, marginTop: 10 }}>tests, every push, in CI</div>
          <div style={{ marginTop: 40, display: "flex", flexDirection: "column", gap: 14 }}>
            {parts.map(([n, l], i) => (
              <div key={l} style={{ display: "flex", alignItems: "baseline", gap: 18, opacity: prog(frame, a + 0.5 + i * 0.2, 0.5) }}>
                <span style={{ width: 90, textAlign: "right", fontSize: 40, fontWeight: 600, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{n}</span>
                <span style={{ fontSize: 30, color: C.subtle }}>{l}</span>
              </div>
            ))}
          </div>
        </div>
      </Leave>
      <Leave order={1}>
        <div style={{ position: "absolute", left: 900, top: 170, width: 900, padding: "28px 32px", borderRadius: 14, background: C.s1, boxShadow: `0 0 0 1px ${C.line2}`, fontFamily: F.mono, fontSize: 16, lineHeight: 1.5, color: C.muted, opacity: prog(frame, a + 0.3, 0.5) }}>
          <div style={{ color: C.ink }}>$ stowaway verify</div>
          {lines.map((l, i) => {
            const p = prog(frame, a + 0.8 + i * (3.8 / lines.length), 0.12);
            const ok = l.trimStart().startsWith("ok");
            return <div key={i} style={{ opacity: p, whiteSpace: "pre-wrap", paddingLeft: ok ? "4.2em" : 0, textIndent: ok ? "-4.2em" : 0, color: /PASS/.test(l) ? C.arrived : l.startsWith(" ") ? C.muted : C.ink }}>{ok ? <><span style={{ color: C.arrived }}>{l.trimStart().slice(0, 2)}</span>{l.trimStart().slice(2)}</> : l}</div>;
          })}
        </div>
        <Tag at={a + 0.6} x={904} y={128}>Real output, recorded {verify.when}; it took {verify.seconds} s</Tag>
      </Leave>
    </>
  );
};
