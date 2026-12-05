// How it works: first records become a Relate graph, routes are learned in Cypher, and a species ranks by its routes.
// Ends on the real site's drawing of the same pattern.
import React from "react";
import { useCurrentFrame } from "remotion";
import { at, back, cue, inOut, prog } from "../lib";
import { placement, Screen } from "../kit";
import type { SceneScript } from "../script";
import { C, F, FPS } from "../theme";
import { Count, Leave, Tag, Text } from "../ui";
import { RESEARCH } from "../research";

// Spain's top insect as of 2000, the places it was already in with their first-record years, and the strength q of
// each place's insect route into Spain, all read from data/capsules/2000.rl
const VIA: [string, number, number][] = [["Barbados", 1993, 0.1185], ["Dominican Republic", 1993, 0.1058], ["Argentina", 1988, 0.099], ["Cuba", 1995, 0.0953], ["Fiji", 1988, 0.0912]];
const CYPHER = [
  "MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon)-[rb:RECORDED_IN]->(b:Region)",
  "WHERE ra.year <= $before AND rb.year > $before AND rb.year <= $until",
  "WITH a, b, count(t) AS v",
  "CREATE (a)-[:MOVED {v: v}]->(b);",
];

export const Graph: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const one = cue(s, 0), two = cue(s, 1), three = cue(s, 2);
  const tx = 330, ty = 500, rx = 840, sx = 1500, sy = 500;
  const ry = (i: number) => 300 + i * 100;
  const out3 = prog(frame, three - 0.2, 0.7, inOut);
  return (
    <>
      <Leave order={0} style={{ opacity: 1 - out3, transform: `scale(${1 - out3 * 0.04})` }}>
        <Text at={one} x={128} y={96} size={30} mono color={C.subtle}>(:Taxon)-[:RECORDED_IN {"{year}"}]-&gt;(:Region)<span style={{ color: prog(frame, two, 0.4) > 0.5 ? C.accentHi : C.tertiary }}>-[:ROUTE]-&gt;(:Region)</span></Text>
        <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
          {VIA.map(([name, year, q], i) => {
            const p = prog(frame, at(s, 0, "dated") + i * 0.12, 0.8, inOut);
            const r = prog(frame, two + 0.3 + i * 0.15, 0.9, inOut);
            const y = ry(i);
            return (
              <g key={name}>
                <path d={`M${tx},${ty} C${tx + 250},${ty} ${rx - 250},${y} ${rx},${y}`} fill="none" stroke={C.species} strokeWidth={2.4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={0.85} />
                <path d={`M${rx + 24},${y} C${rx + 300},${y} ${sx - 260},${sy} ${sx},${sy}`} fill="none" stroke={C.accent} strokeWidth={q * 50} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - r} opacity={0.9} />
                <rect x={rx} y={y - 12} width={24} height={24} rx={4} fill={C.s2} stroke={C.muted} strokeWidth={2} opacity={p} />
                <text x={rx - 16} y={y - 14} textAnchor="end" fontFamily={F.sans} fontSize={26} fill={C.ink} opacity={p}>{name} <tspan fontFamily={F.mono} fontSize={20} fill={C.subtle}>{year}</tspan></text>
                <text x={rx + 40} y={y - 14} fontFamily={F.mono} fontSize={20} fill={C.accentHi} opacity={r}>q {q.toFixed(3)}</text>
              </g>
            );
          })}
          <circle cx={tx} cy={ty} r={20 * prog(frame, one, 0.6, back)} fill={C.species} />
          <text x={tx - 34} y={ty - 8} textAnchor="end" fontFamily={F.sans} fontSize={32} fontWeight={600} fill={C.ink} opacity={prog(frame, one + 0.2, 0.5)}>Asian tiger</text>
          <text x={tx - 34} y={ty + 30} textAnchor="end" fontFamily={F.sans} fontSize={32} fontWeight={600} fill={C.ink} opacity={prog(frame, one + 0.2, 0.5)}>mosquito</text>
          <circle cx={sx} cy={sy} r={26 * prog(frame, two + 0.6, 0.6, back)} fill={C.accentHi} />
          <text x={sx + 46} y={sy + 12} fontFamily={F.sans} fontSize={40} fontWeight={600} fill={C.ink} opacity={prog(frame, two + 0.7, 0.5)}>Spain</text>
        </svg>
        <Text at={at(s, 0, "79")} x={128} y={820} size={30} color={C.muted}><span style={{ color: C.ink, fontWeight: 600 }}><Count at={at(s, 0, "79")} to={RESEARCH.records} /></span> first records, each a dated RECORDED_IN</Text>
        {t > two ? (
          <div style={{ position: "absolute", left: 1010, top: 830, width: 820, fontFamily: F.mono, fontSize: 17, lineHeight: 1.55, color: C.muted, opacity: prog(frame, two + 0.8, 0.6) }}>
            {CYPHER.map((l, i) => <div key={i} style={{ whiteSpace: "pre", overflow: "hidden", clipPath: `inset(0 ${(1 - prog(frame, two + 0.8 + i * 0.25, 0.7)) * 100}% 0 0)` }}>{l}</div>)}
          </div>
        ) : null}
        {t > two ? <Tag at={two + 1.0} x={1010} y={790}>Route learning in Relate: queries/learn, {RESEARCH.routes.toLocaleString("en-US")} ROUTE edges</Tag> : null}
      </Leave>
      {t > three - 0.4 ? (
        <Screen {...placement(s)} url="stowaway.byharsh.cv/watch?place=80&year=2000&view=graph" label="The real site: the Relate graph behind Spain's list" at={three - 0.2}
          shots={[[0, 860, 560, 1.16], [3, 850, 570, 1.22]]} />
      ) : null}
    </>
  );
};
