// The YouTube thumbnail: npm run still -- thumb  (out/thumbnail.png, 1280 x 720)
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { placeByName, Route, World } from "./kit";
import { C, F } from "./theme";
import { display, useFonts } from "./ui";

export const FROM = ["Barbados", "Dominican Republic", "Argentina", "Cuba", "Fiji"];
export const Thumb: React.FC = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ background: C.canvas }}>
      <World x={330} y={600} view={[-20, 20, 1.45]} at={-5} dots={0.5} points={0.6}>
        {(pt) => {
          const es = placeByName("Spain");
          return (
            <>
              {FROM.map((n, i) => { const p = placeByName(n); return p ? <Route key={n} a={pt(p.lon, p.lat)} b={pt(es.lon, es.lat)} at={-5} color={C.accent} width={4} bend={0.18 + i * 0.03} /> : null; })}
              <circle cx={pt(es.lon, es.lat)[0]} cy={pt(es.lon, es.lat)[1]} r={16} fill={C.arrived} />
            </>
          );
        }}
      </World>
      <div style={{ position: "absolute", left: 110, top: 150, ...display(190), color: C.ink, width: 1100 }}>What&nbsp;lands<br />next?</div>
      <div style={{ position: "absolute", left: 116, top: 590, ...display(56), fontWeight: 500, color: C.muted, width: 900 }}>A Relate graph of 79,621 first records</div>
      <Img src={staticFile("img/lockup-dark.svg")} style={{ position: "absolute", left: 116, bottom: 120, height: 92 }} />
      <div style={{ position: "absolute", right: 110, bottom: 132, fontFamily: F.mono, fontSize: 40, color: C.subtle }}>stowaway.byharsh.cv</div>
    </AbsoluteFill>
  );
};
