// What Relate does underneath, and the hang we found in it.
import React from "react";
import { useCurrentFrame } from "remotion";
import { at, cue, prog } from "../lib";
import type { SceneScript } from "../script";
import { C, F } from "../theme";
import { Leave, Line, Tag } from "../ui";
import { RESEARCH } from "../research";

const ROWS: [phrase: string, code: string, words: string][] = [
  ["sealed", "capsules/1980.rl  1990.rl  2000.rl  2010.rl", "Sealed one-file capsules: each knows nothing after its year"],
  ["three kinds", "FULLTEXT   VECTOR SEARCH   point.distance", "Names, species that spread alike, what is within 800 km"],
  ["what-if", "CREATE  →  re-score  →  DELETE", "A what-if sighting, scored and undone in one transaction"],
  ["transaction", "@relate/relate-wasm  +  OPFS", "The same graph in your browser tab, and as an MCP server"],
];

export const Relate: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame();
  const two = cue(s, 1);
  const dim = prog(frame, two - 0.2, 0.6);
  return (
    <>
      <Line text="Relate does the work." from={cue(s, 0)} x={128} y={110} size={84} />
      <Leave order={1} style={{ opacity: 1 - dim * 0.75 }}>
        {ROWS.map(([phrase, code, words], i) => {
          const p = prog(frame, at(s, 0, phrase) + (phrase === "transaction" ? 0.5 : -0.1), 0.6);
          return (
            <div key={code} style={{ position: "absolute", left: 128, top: 290 + i * 132, width: 1660, display: "flex", alignItems: "baseline", gap: 48, opacity: p, transform: `translateY(${(1 - p) * 16}px)`, borderTop: `1px solid ${C.line}`, paddingTop: 26 }}>
              <div style={{ width: 760, fontFamily: F.mono, fontSize: 30, color: C.accentHi, whiteSpace: "nowrap" }}>{code}</div>
              <div style={{ fontFamily: F.sans, fontSize: 32, color: C.muted, lineHeight: 1.3 }}>{words}</div>
            </div>
          );
        })}
      </Leave>
      {frame / 30 > two - 0.2 ? (
        <Leave order={0}>
          <div style={{ position: "absolute", left: 420, top: 360, width: 1080, padding: "40px 48px", borderRadius: 16, background: C.s1, boxShadow: `0 0 0 1px ${C.line2}, 0 30px 90px rgba(0,0,0,.7)`, opacity: prog(frame, two, 0.6), transform: `translateY(${(1 - prog(frame, two, 0.6)) * 24}px)`, fontFamily: F.sans }}>
            <div style={{ fontFamily: F.mono, fontSize: 30, color: C.accentHi }}>relatedb/relate#{RESEARCH.relateIssue}</div>
            <div style={{ fontSize: 44, fontWeight: 600, color: C.ink, marginTop: 14, letterSpacing: "-0.015em" }}>A process forked after a store loads hangs on its first connect</div>
            <div style={{ fontSize: 30, color: C.muted, marginTop: 18, lineHeight: 1.35 }}>Traced with gdb, cut to 15 lines, filed with a fix and a regression test</div>
          </div>
          <Tag at={two + 0.8} x={424} y={312} tone="accent">Found while building STOWAWAY</Tag>
        </Leave>
      ) : null}
    </>
  );
};
