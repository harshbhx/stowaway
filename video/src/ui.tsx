// The pieces every scene shares, drawn in STOWAWAY's own look.
import React, { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { leaving, useExit } from "./clock";
import { clamp01, exit, prog } from "./lib";
import { C, F, FPS, M } from "./theme";

// --- fonts: the site's own, loaded before the first frame ---
const FONTS: [string, string, string][] = [
  ["Inter", "fonts/inter.woff2", "100 900"],
  ["Geist Mono", "fonts/geist-mono.woff2", "100 900"],
];
export const useFonts = () => {
  const [handle] = useState(() => delayRender("fonts"));
  useEffect(() => {
    Promise.all(
      FONTS.map(([family, file, weight]) =>
        new FontFace(family, `url(${staticFile(file)}) format("woff2")`, { weight }).load().then((x) => (document.fonts as unknown as { add(f: FontFace): void }).add(x)),
      ),
    ).then(() => continueRender(handle));
  }, [handle]);
};
/** A dark halo for type that sits on footage or the map. */
export const HALO = "0 0 18px rgba(1,1,2,.95), 0 0 6px rgba(1,1,2,.9), 0 1px 2px rgba(1,1,2,.95)";
/** Headlines: Inter at display size, tight but not cramped (DESIGN.md: no negative tracking on small text). */
export const display = (size: number): React.CSSProperties => ({ fontFamily: F.sans, fontWeight: 600, fontSize: size, lineHeight: 1.04, letterSpacing: size >= 80 ? "-0.028em" : "-0.015em", fontFeatureSettings: '"cv11", "ss01"' });

// --- words that arrive: each word rises out of a mask, 60 ms apart ---
export const Words: React.FC<{ text: string; at: number; stagger?: number; style?: React.CSSProperties }> = ({ text, at, stagger = 0.06, style }) => {
  const frame = useCurrentFrame();
  return (
    <span style={style}>
      {text.split(" ").map((w, i) => {
        const p = prog(frame, at + i * stagger, 0.55);
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", paddingBottom: "0.14em", marginBottom: "-0.14em" }}>
            <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 108}%)`, opacity: p > 0 ? 1 : 0 }}>{w}&nbsp;</span>
          </span>
        );
      })}
    </span>
  );
};

/** A headline that comes in word by word and leaves before the cut (or at `to`). */
export const Line: React.FC<{ text: string; from: number; to?: number; x?: number; y: number; w?: number; size?: number; color?: string; align?: "left" | "center" | "right"; weight?: number }> = ({ text, from, to, x = M, y, w = 1400, size = 88, color = C.ink, align = "left", weight }) => {
  const frame = useCurrentFrame();
  const auto = useExit(0);
  const o = Math.max(auto, to === undefined ? 0 : prog(frame, to, 0.4, exit));
  if (frame < from * FPS - 1 || o >= 1) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, color, ...display(size), fontWeight: weight ?? 600, opacity: 1 - o, filter: o > 0 ? `blur(${o * 10}px)` : undefined, transform: `translateY(${-o * 20}px)`, textShadow: HALO }}>
      <Words text={text} at={from} />
    </div>
  );
};

/** Plain text that fades up. */
export const Text: React.FC<{ at: number; x: number; y: number; w?: number; size?: number; color?: string; weight?: number; align?: "left" | "center" | "right"; mono?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ at, x, y, w, size = 32, color = C.muted, weight = 400, align = "left", mono = false, children, style }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 0.6), o = useExit(2);
  return <div style={{ position: "absolute", left: x, top: y, width: w, textAlign: align, fontFamily: mono ? F.mono : F.sans, fontSize: size, lineHeight: 1.38, fontWeight: weight, color, opacity: p * (1 - o), transform: `translateY(${(1 - p) * 14 - o * 20}px)`, filter: o > 0 ? `blur(${o * 8}px)` : undefined, textShadow: HALO, ...style }}>{children}</div>;
};

/** A small honest label: what a picture is, or where a number comes from. A short line draws, and the words follow. */
export const Tag: React.FC<{ at?: number; x?: number; right?: number; y: number; tone?: "accent" | "quiet" | "arrived"; size?: number; children: React.ReactNode }> = ({ at = 0.3, x, right, y, tone = "quiet", size = 22, children }) => {
  const frame = useCurrentFrame();
  const line = prog(frame, at, 0.45), words = prog(frame, at + 0.15, 0.6), o = useExit(3);
  if (line <= 0) return null;
  const col = tone === "accent" ? C.accentHi : tone === "arrived" ? C.arrived : C.subtle;
  return (
    <div style={{ position: "absolute", left: x, right, top: y, display: "flex", alignItems: "center", gap: 12, fontFamily: F.sans, fontSize: size, fontWeight: 500, color: tone === "quiet" ? C.muted : col, textShadow: HALO, whiteSpace: "nowrap", ...leaving(o) }}>
      <svg width={28} height={4} style={{ flex: "none", overflow: "visible" }}><line x1={0} y1={2} x2={28 * line} y2={2} stroke={col} strokeWidth={2.5} strokeLinecap="round" /></svg>
      <span style={{ clipPath: `inset(-20% ${(1 - words) * 100}% -20% 0)` }}>{children}</span>
    </div>
  );
};

/** Burnt-in captions of the narration, so the film works muted. */
export const Caption: React.FC<{ lines: { text: string; from: number; to: number }[] }> = ({ lines }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const cur = lines.find((l, i) => t >= l.from - 0.05 && t < (lines[i + 1]?.from ?? l.to + 0.4));
  if (!cur) return null;
  const p = clamp01((t - cur.from + 0.05) / 0.2);
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center", opacity: p }}>
      <div style={{ maxWidth: 1400, padding: "6px 18px", borderRadius: 8, background: "rgba(1,1,2,.72)", fontFamily: F.sans, fontSize: 31, fontWeight: 500, lineHeight: 1.32, color: C.ink, textAlign: "center" }}>{cur.text}</div>
    </div>
  );
};

/** A number that counts up to its value as it arrives. */
export const Count: React.FC<{ at: number; to: number; dur?: number; suffix?: string; prefix?: string; decimals?: number; sep?: boolean }> = ({ at, to, dur = 1.3, suffix = "", prefix = "", decimals = 0, sep = true }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, dur);
  const v = to * p;
  const s = decimals ? v.toFixed(decimals) : sep ? Math.round(v).toLocaleString("en-US") : String(Math.round(v));
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{prefix}{s}{suffix}</span>;
};

/** The grain that sits over every frame, so footage, type and drawings read as one picture. */
export const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  return <img src={staticFile(`grain/g${frame % 6}.png`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "overlay", opacity: 0.12, pointerEvents: "none" }} />;
};

/** Everything inside leaves together before the cut. */
export const Leave: React.FC<{ order?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ order = 1, children, style }) => {
  const o = useExit(order);
  return <div style={{ position: "absolute", inset: 0, ...leaving(o), ...style }}>{children}</div>;
};
