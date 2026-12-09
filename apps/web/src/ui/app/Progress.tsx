// How the graph's first opening reads on screen. One story, told in three places that never move the page:
// the graph card in the sidebar (the full status, for screen readers too), a thin line along the top of the
// page (for phones, where the sidebar is a drawer), and a ring around Pip (pip/Companion.tsx). Numbers ease
// toward the worker's progress instead of jumping. A reopen from browser storage (a later visit, a reload) tells
// none of it: only the top line, and only if the opening takes long enough to notice.
import { useEffect, useRef, useState } from "react";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { Text } from "@astryxdesign/core/Text";
import { building, engine, useEngine, useEngineStatus } from "../../engine/client";
import type { Stage } from "../../engine/types";

const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that eases toward its target (about 60% of the way every 250 ms), so progress glides. */
export function useTween(target: number, ms = 250): number {
  const [v, setV] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    if (still()) {
      now.current = target;
      setV(target);
      return;
    }
    let raf = 0;
    let t = performance.now();
    const step = (at: number) => {
      // a frame's time can be earlier than the moment the effect ran: never step backwards (that read "-208%")
      const k = 1 - Math.pow(0.4, Math.max(0, at - t) / ms);
      t = at;
      now.current += (target - now.current) * k;
      if (Math.abs(target - now.current) < 0.05) now.current = target;
      setV(now.current);
      if (now.current !== target) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** Whether this opening is a first visit (downloading or building), remembered once seen, so the short step
 *  between the downloads and the build ("Opening browser storage") doesn't flip the words or hide the steps. */
let sawFirst = false;
export function isFirstVisit(s: Stage): boolean {
  // a browser that has opened the graph before is reopening it (its downloads come from the cache), unless the
  // graph turns out to need building again
  if (building(s.stage) || (!engine.kept && s.label.startsWith("Downloading"))) sawFirst = true;
  return sawFirst;
}

/** The graph is being reopened from browser storage: nothing about it is shown but the top line. */
export const isReopen = (s: Stage) => engine.kept && !isFirstVisit(s) && !s.note;

/** What the graph is doing, in two or three words. */
export function stageTitle(s: Stage["stage"], label: string): string {
  if (s === "download") return "Downloading the records";
  if (building(s)) return "Building the graph";
  if (s === "manifest") return label.startsWith("Downloading") ? "Downloading Relate" : "Starting Relate";
  return sawFirst && s === "open" ? "Building the graph" : "Opening the graph";
}

/** A bar: a track and a fill that glides. As a progress bar (the default) it is determinate once there is a number,
 *  a sweep before; as a meter it shows a measure, such as a score against number 1, and is never read as loading. */
export function Bar({ value, label, tone = "accent", meter = false }: { value: number | null; label: string; tone?: "accent" | "arrived"; meter?: boolean }) {
  const v = useTween(value ?? 0);
  return (
    <div
      className={`gbar tone-${tone}${value == null ? " is-sweep" : ""}`}
      role={meter ? "meter" : "progressbar"}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value == null ? undefined : Math.round(value)}
    >
      <i style={{ transform: `scaleX(${Math.max(0.015, v / 100)})` }} />
    </div>
  );
}

/** The graph's status at the foot of the sidebar, and the page's one live region for it. It is a card while the
 *  graph opens (the whole story), one quiet line once it is ready, and a dot on the collapsed rail. */
export function EngineCard({ rail = false }: { rail?: boolean }) {
  const { info, stage, error } = useEngine();
  const pct = Math.round(stage.pct * 100);
  const shown = useTween(info ? 100 : pct);
  // a tab building its own copy because another tab holds the kept graph is not a first visit
  const first = isFirstVisit(stage) && !stage.note;
  const quiet = !info && !error && isReopen(stage);
  const title = error ? "The graph could not start" : info ? "Graph ready" : quiet ? "Opening the graph" : stageTitle(stage.stage, stage.label);
  const state = error ? "is-error" : info ? "is-ready" : "is-busy";
  if (rail) {
    return (
      <Tooltip placement="end" content={info ? `Graph ready, ${info.records.toLocaleString("en")} first records` : error || quiet ? title : `${title}, ${Math.round(shown)}%`} hasHoverIndication={false}>
        <div role="status" aria-live="polite" className={`engine is-rail ${state}`}>
          <span className="engine-orb" aria-hidden="true" />
          <span className="visually-hidden">{title}</span>
        </div>
      </Tooltip>
    );
  }
  if (info && !error) {
    const line = `Graph ready, ${info.fromCache ? "opened" : "built"} in ${(info.loadMs / 1000).toFixed(1)} s`;
    return (
      <Tooltip placement="above" alignment="start" content={`Relate ${info.version}, ${info.records.toLocaleString("en")} first records, in this tab.`} hasHoverIndication={false}>
        <div role="status" aria-live="polite" className={`engine is-line ${state}`}>
          <span className="engine-orb" aria-hidden="true" />
          <Text type="supporting">{line}</Text>
          {stage.stage === "routes" && <span className="engine-step engine-more" aria-hidden="true">{stage.label}</span>}
        </div>
      </Tooltip>
    );
  }
  return (
    <div role="status" aria-live="polite" className={`engine ${state}`}>
      <div className="engine-top">
        <span className="engine-orb" aria-hidden="true" />
        <Text weight="semibold">{title}</Text>
        {!error && !quiet && <span className="engine-pct" aria-hidden="true">{Math.round(shown)}%</span>}
      </div>
      {error ? (
        <Text type="supporting">{error}</Text>
      ) : quiet ? (
        <Text type="supporting">Opening the graph your browser keeps.</Text>
      ) : (
        <>
          <Bar value={stage.stage === "manifest" && stage.pct < 0.01 ? null : pct} label={stage.label} />
          {/* the step in progress changes many times a second: shown, but kept out of the live region's speech */}
          <span className="engine-step" aria-hidden="true">{stage.label}</span>
          <Text type="supporting">{stage.note ?? (first ? "First visit only: the records become a graph in your browser. The lists already show the sealed forecast." : "Opening the graph your browser keeps.")}</Text>
        </>
      )}
    </div>
  );
}

/** The graph's progress as a dot, for the phone's top bar while the graph opens: nothing once it is ready.
 *  Not a live region (the drawer's card is), only a picture with a name. */
export function EngineDot() {
  const { info, stage, error } = useEngineStatus();
  // a reopen from browser storage shows only the top line
  if (info || error || stage.pct <= 0 || isReopen(stage)) return null;
  const pct = Math.round(stage.pct * 100);
  return <span className="engine-dot" role="img" aria-label={`Opening the graph, ${pct}%`} style={{ ["--p" as string]: `${pct}%` }} />;
}

/** A hairline along the top of the page while the graph opens: no words, no layout, gone when it is ready.
 *  It waits a moment before it shows, so a quick reopen from browser storage never flashes it. On a phone, where
 *  the graph card is in the closed menu, it is the graph's status: it sits under the top bar, shows at once on a
 *  first visit, and says what it is to screen readers. */
export function ProgressLine() {
  const { info, stage, error } = useEngine();
  const narrow = useMediaQuery("(max-width: 1100px)");
  // after the graph is ready, a page can still be loading a year's routes into it: the line shows that too
  const busy = !info || stage.stage === "routes";
  const [gone, setGone] = useState(!busy);
  const v = useTween(!busy ? 100 : info ? 70 : Math.max(2, stage.pct * 100), 300);
  useEffect(() => {
    if (busy) return setGone(false);
    const t = setTimeout(() => setGone(true), 900);
    return () => clearTimeout(t);
  }, [busy]);
  if (gone || error) return null;
  const first = !info && !isReopen(stage);
  return (
    <>
      <div className={`graph-line${busy ? "" : " is-done"}${info && busy ? " is-sweep" : ""}${first ? " is-first" : ""}`} aria-hidden="true">
        <i style={{ transform: `scaleX(${v / 100})` }} />
      </div>
      {narrow && !info && <span className="visually-hidden" role="status">{first ? `${stageTitle(stage.stage, stage.label)}, first visit only` : "Opening the graph your browser keeps"}</span>}
    </>
  );
}

/** The engine's progress as 0 to 1 while it opens, or null when there is nothing to show: not started (it is
 *  not started here), ready or failed. */
export function useOpening(): number | null {
  const { info, stage, error } = useEngineStatus();
  return info || error || stage.pct <= 0 || isReopen(stage) ? null : stage.pct;
}

/** What the graph is doing, in words. Only this redraws as the graph builds, not the page around it. */
export function StageText({ lower = false }: { lower?: boolean }) {
  const { info, stage } = useEngineStatus();
  const t = info ? "Asking the graph" : isReopen(stage) ? "Opening the graph your browser keeps" : stage.label;
  return <>{lower ? t.toLowerCase() : t}</>;
}
