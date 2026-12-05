// The real site on screen, and the world map the film draws on.
import React from "react";
import { interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from "remotion";
import { leaving, useExit } from "./clock";
import { cue, inOut, out, prog } from "./lib";
import clips from "./clips.json";
import type { SceneScript } from "./script";
import land from "./data/land.json";
import places from "./data/places.json";
import { C, F, FPS } from "./theme";
import { HALO } from "./ui";

/** Where a scene plays its clip (src/clips.json): the second it starts, what it skips, how fast it plays. */
export const placement = (s: SceneScript) => {
  const c = (clips as unknown as Record<string, { clip: string; line: number | null; offset: number; trim: number; rate: number }>)[s.id];
  return { clip: c.clip, from: (c.line === null ? 0 : cue(s, c.line)) + c.offset, trim: c.trim, rate: c.rate };
};

// --- footage of the real site: 1440 x 900 CSS pixels, filmed at 1.25x (scripts/footage.mjs) ---
export const VW = 1440, VH = 900;
/** A camera move over the page: at each second, the page point at the centre and how far in (1 = whole page). */
export type Shot = [t: number, cx: number, cy: number, zoom: number][];
const camera = (shots: Shot, t: number) => {
  if (t <= shots[0][0]) return shots[0];
  for (let i = 1; i < shots.length; i++) {
    const [t1] = shots[i];
    if (t <= t1) {
      const [t0] = shots[i - 1];
      const e = inOut((t - t0) / Math.max(1e-6, t1 - t0));
      return shots[i - 1].map((v, k) => v + (shots[i][k] - v) * e) as Shot[number];
    }
  }
  return shots[shots.length - 1];
};

/** The site in a quiet browser window, with its address and an honest label in the title bar.
 *  `from` is the second (of the scene) the clip starts playing; `trim` skips the clip's first seconds. */
export const Screen: React.FC<{
  clip: string; url: string; label: string; at?: number; from?: number; trim?: number; rate?: number; shots?: Shot;
  x?: number; y?: number; w?: number; children?: React.ReactNode;
}> = ({ clip, url, label, at = 0, from = 0, trim = 0, rate = 1, shots = [[0, VW / 2, VH / 2, 1]], x = 160, y = 34, w = 1600, children }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const a = prog(frame, at, 0.8), o = useExit(1);
  const h = (w * VH) / VW, bar = 42;
  const [, cx0, cy0, z] = camera(shots, t);
  // never look past the page's edges
  const cx = Math.min(VW - VW / (2 * z), Math.max(VW / (2 * z), cx0)), cy = Math.min(VH - VH / (2 * z), Math.max(VH / (2 * z), cy0));
  const s = (w / VW) * z;
  const left = w / 2 - cx * s, top = h / 2 - cy * s;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h + bar, borderRadius: 14, overflow: "hidden", background: C.s1, boxShadow: `0 0 0 1px ${C.line2}, 0 40px 120px rgba(0,0,0,.6)`, opacity: a, transform: `translateY(${(1 - a) * 30}px) scale(${0.97 + 0.03 * a})`, ...leaving(o) }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: bar, display: "flex", alignItems: "center", gap: 14, padding: "0 18px", borderBottom: `1px solid ${C.line}`, background: C.s2 }}>
        <div style={{ display: "flex", gap: 8 }}>{[0, 1, 2].map((i) => <span key={i} style={{ width: 11, height: 11, borderRadius: 6, background: C.line2 }} />)}</div>
        <div style={{ marginLeft: 10, padding: "4px 14px", borderRadius: 7, background: C.canvas, border: `1px solid ${C.line}`, fontFamily: F.mono, fontSize: 18, color: C.muted }}>{url}</div>
        <div style={{ marginLeft: "auto", fontFamily: F.sans, fontSize: 18, fontWeight: 500, color: C.subtle }}>{label}</div>
      </div>
      <div style={{ position: "absolute", left: 0, top: bar, width: w, height: h, overflow: "hidden" }}>
        <div style={{ position: "absolute", left, top, width: VW, height: VH, transformOrigin: "0 0", transform: `scale(${s})` }}>
          <Sequence from={Math.round(from * FPS)} layout="none">
            <OffthreadVideo src={staticFile(`clips/${clip}.mp4`)} trimBefore={Math.round(trim * FPS)} playbackRate={rate} muted style={{ width: VW, height: VH }} />
          </Sequence>
        </div>
        {children}
      </div>
    </div>
  );
};

// --- the world, as the site draws it: land as dots, the 267 places as points ---
export interface Place { id: number; name: string; lat: number; lon: number }
export const PLACES = places as Place[];
export const placeByName = (n: string) => PLACES.find((p) => p.name === n)!;
/** Equal Earth projection (Šavrič, Patterson & Jenny 2018), scaled so the world is `w` wide. */
export const project = (lon: number, lat: number, w: number): [number, number] => {
  const A1 = 1.340264, A2 = -0.081106, A3 = 0.000893, A4 = 0.003796, M = Math.sqrt(3) / 2;
  const l = (lon * Math.PI) / 180, p = (lat * Math.PI) / 180;
  const th = Math.asin(M * Math.sin(p)), t2 = th * th, t6 = t2 * t2 * t2;
  const x = (l * Math.cos(th)) / (M * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2)));
  const y = th * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
  const k = w / (2 * 2.7066);
  return [x * k, -y * k];
};
const LAND: [number, number][] = [];
for (let i = 0; i < (land as number[]).length; i += 2) LAND.push([(land as number[])[i] / 10, (land as number[])[i + 1] / 10]);

/** The world map: land dots, place points, and whatever is drawn on top in map coordinates (children get
 *  `pt(lon, lat)`). `view` zooms the map: [centre lon, centre lat, zoom]. */
export const World: React.FC<{
  w?: number; x?: number; y?: number; at?: number; dots?: number; points?: number; view?: [number, number, number];
  children?: (pt: (lon: number, lat: number) => [number, number]) => React.ReactNode;
}> = ({ w = 1920, x = 0, y = 540, at = 0, dots = 0.32, points = 0.55, view = [10, 10, 1], children }) => {
  const frame = useCurrentFrame();
  const a = prog(frame, at, 1.2, out);
  const [vlon, vlat, z] = view;
  const [ox, oy] = project(vlon, vlat, w * z);
  // (x, y) is where the view's centre lands, measured from the middle of the frame (x) and the top (y)
  const at2 = (lon: number, lat: number): [number, number] => { const [px, py] = project(lon, lat, w * z); return [960 + x + (px - ox), y + (py - oy)]; };
  return (
    <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <g opacity={a}>
        {LAND.map(([lon, lat], i) => { const [px, py] = at2(lon, lat); return px > -20 && px < 1940 && py > -20 && py < 1100 ? <circle key={i} cx={px} cy={py} r={1.7 * Math.sqrt(z)} fill={C.line2} opacity={dots / 0.32 * 0.9} /> : null; })}
        {points > 0 ? PLACES.map((p) => { const [px, py] = at2(p.lon, p.lat); return <circle key={p.id} cx={px} cy={py} r={2.6} fill={C.subtle} opacity={points} />; }) : null}
      </g>
      {children ? children(at2) : null}
    </svg>
  );
};

/** A route drawn as a great-ish arc from a to b, growing over `dur` seconds from `at`. */
export const Route: React.FC<{ a: [number, number]; b: [number, number]; at: number; dur?: number; color?: string; width?: number; opacity?: number; bend?: number }> = ({ a, b, at, dur = 1.1, color = C.accent, width = 2.4, opacity = 0.9, bend = 0.22 }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, dur, inOut);
  if (p <= 0) return null;
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const c: [number, number] = [mx - dy * bend, my + dx * bend * 0.4 - Math.hypot(dx, dy) * bend * 0.5];
  const d = `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`;
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={opacity} />;
};

/** A label on the map, beside a point. */
export const MapLabel: React.FC<{ p: [number, number]; at: number; children: React.ReactNode; dx?: number; dy?: number; size?: number; color?: string; align?: "left" | "right" }> = ({ p, at, children, dx = 14, dy = -14, size = 24, color = C.muted, align = "left" }) => {
  const frame = useCurrentFrame();
  const a = prog(frame, at, 0.5);
  return (
    <text x={p[0] + (align === "left" ? dx : -dx)} y={p[1] + dy} textAnchor={align === "left" ? "start" : "end"} fontFamily={F.sans} fontSize={size} fontWeight={500} fill={color} opacity={a} style={{ paintOrder: "stroke", stroke: C.canvas, strokeWidth: 6, strokeLinejoin: "round" }}>{children}</text>
  );
};
export const lerpN = (f: number, a: number[], b: number[]) => interpolate(f, a, b, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
export { HALO };
