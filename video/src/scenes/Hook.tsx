// Spain, 2004: the first record of the Asian tiger mosquito, and the list made from records up to 2000 that put it first.
import React from "react";
import { useCurrentFrame } from "remotion";
import { at, back, cue, prog } from "../lib";
import { placeByName, placement, Route, Screen, World } from "../kit";
import type { SceneScript } from "../script";
import { C, FPS } from "../theme";
import { Line, Tag, Text } from "../ui";
import { RESEARCH } from "../research";

const FROM = ["Barbados", "Dominican Republic", "Argentina", "Cuba"];

export const Hook: React.FC<{ s: SceneScript }> = ({ s }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const land = at(s, 0, "first recorded");
  const two = cue(s, 1);
  const drift = 1.5 + t * 0.012;
  const slide = prog(frame, two - 0.2, 1.0);
  return (
    <>
      <World x={260 - slide * 760} y={600} view={[-35, 18, drift]} at={0} dots={0.42} points={0.5}>
        {(pt) => {
          const es = placeByName("Spain");
          const e = pt(es.lon, es.lat);
          const p = prog(frame, land, 0.7, back), ring = prog(frame, land + 0.1, 1.4);
          return (
            <>
              {FROM.map((n, i) => { const a = placeByName(n); return <Route key={n} a={pt(a.lon, a.lat)} b={e} at={two + 0.1 + i * 0.18} dur={1.3} color={C.accent} width={3} bend={0.16 + i * 0.03} opacity={0.85} />; })}
              <circle cx={e[0]} cy={e[1]} r={30 * ring} fill="none" stroke={C.arrived} strokeWidth={2} opacity={(1 - ring) * 0.9} />
              <circle cx={e[0]} cy={e[1]} r={11 * p} fill={C.arrived} />
            </>
          );
        }}
      </World>
      <Line text="Spain, 2004." from={at(s, 0, "2004") + 0.1} x={128} y={110} size={150} />
      <Text at={land} x={134} y={282} size={38} color={C.muted}>First record of the {RESEARCH.spain.first}</Text>
      {t > two - 0.3 ? (
        <>
          <Screen {...placement(s)} url="stowaway.byharsh.cv/watch?place=80&year=2000" label="The real site" at={two}
            x={900} y={380} w={900} shots={[[0, 642, 720, 1.93]]} />
          <Tag at={two + 0.6} x={904} y={338} tone="accent">Spain&apos;s insect list, made from records up to 2000</Tag>
        </>
      ) : null}
    </>
  );
};
