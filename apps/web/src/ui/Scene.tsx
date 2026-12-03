// The place the whole site stands in: a container terminal. A scene is a strip of sky over the quay;
// containers on it carry the numbers; cranes stand behind. Night shift in dark mode, morning shift in light.
import type { CSSProperties, ReactNode } from "react";
import { CountUp } from "../fx/CountUp";
import { INK_ON, type Paint } from "./paints";

export { GROUP_PAINT, type Paint } from "./paints";

export interface CrateProps {
  paint: Paint;
  label: ReactNode;
  /** a number to count up to, or … */
  to?: number;
  decimals?: number;
  suffix?: string;
  /** … anything else to stencil on the container */
  value?: ReactNode;
}

/** A container: one number and what it counts. */
export function Crate({ paint, label, to, decimals, suffix, value, i = 0 }: CrateProps & { i?: number }) {
  return (
    <div className={`crate paint-${paint}${INK_ON.includes(paint) ? " ink" : ""}`} style={{ "--i": i } as CSSProperties}>
      <span className="crate-n">{to != null ? <CountUp to={to} decimals={decimals} suffix={suffix} delay={0.3 + i * 0.11} /> : value}</span>
      <span className="crate-l">{label}</span>
    </div>
  );
}

/** Ship-to-shore cranes, as a far silhouette. */
function Cranes() {
  const crane = (
    <g fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round">
      <path d="M96 300V92M196 300V92" strokeWidth="9" />
      <path d="M96 150h100M96 236h100M96 236l100-86M96 150l100 86" strokeWidth="4" />
      <path d="M-20 92h330" strokeWidth="10" />
      <path d="M146 92V26M146 26-8 88M146 26l150 62" strokeWidth="4" />
      <path d="M34 92v84M58 92v84" strokeWidth="2" />
      <rect x="20" y="176" width="52" height="9" fill="currentColor" stroke="none" />
      <rect x="126" y="70" width="40" height="22" fill="currentColor" stroke="none" />
    </g>
  );
  return (
    <svg className="scene-art" viewBox="-30 0 640 300" aria-hidden="true" focusable="false">
      <g transform="translate(330 96) scale(0.68)" opacity="0.6">{crane}</g>
      <g transform="translate(60 0)">{crane}</g>
      <path d="M-30 300h670" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** The stowaway on its own, for sitting on top of a stack. */
function Stowaway() {
  return (
    <svg viewBox="0 0 84 62" aria-hidden="true" focusable="false">
      <path d="M32 42q-7-20-23-22M52 42q7-20 23-22" fill="none" stroke="var(--color-accent)" strokeWidth="8" strokeLinecap="round" />
      <path d="M18 62a24 24 0 0 1 48 0z" fill="var(--color-accent)" />
      <circle cx="33" cy="50" r="4" fill="var(--sw-ink)" />
      <circle cx="51" cy="50" r="4" fill="var(--sw-ink)" />
    </svg>
  );
}

/** A strip of sky over the quay. `band` is the short version that heads every page but the first. */
export function Scene({ children, band = false, close = false }: { children: ReactNode; band?: boolean; close?: boolean }) {
  return (
    <section className={close ? "scene band close" : band ? "scene band" : "scene"}>
      <Cranes />
      <div className="wrap scene-grid">{children}</div>
      <div className="quay" aria-hidden="true" />
    </section>
  );
}

/** Stacks of containers standing on the quay. The stowaway sits on the tallest; a scanner passes now and then. */
export function Yard({ stacks }: { stacks: CrateProps[][] }) {
  const tallest = stacks.reduce((best, s, i) => (s.length > stacks[best].length ? i : best), 0);
  let n = 0;
  return (
    <div className="yard">
      {stacks.map((stack, s) => (
        <div className="stack" key={s}>
          {s === tallest && <div className="yard-bug"><Stowaway /></div>}
          {stack.map((c) => <Crate key={String(c.label)} {...c} i={n++} />)}
        </div>
      ))}
      <div className="yard-scan" aria-hidden="true" />
    </div>
  );
}
