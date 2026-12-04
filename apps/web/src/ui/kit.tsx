// STOWAWAY's own parts. DESIGN.md lists each one, what it is for and where its pattern comes from.
import type { CSSProperties, ReactNode } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Icon } from "@astryxdesign/core/Icon";
import { Link, type LinkProps } from "@astryxdesign/core/Link";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { useEngine } from "../engine/client";
import { Pip } from "./pip/Pip";
import { GROUP_PAINT } from "./paints";

/** An inline link that takes the size and weight of the sentence it sits in. */
export function A(props: LinkProps) {
  return <Link type="inherit" {...props} />;
}

/* ------------------------------------------------------------------ page furniture */
/** The head of a page: its name, one sentence, and whatever the page is steered with. */
export function PageHead({ title, children, end, controls }: { title: ReactNode; children?: ReactNode; end?: ReactNode; controls?: ReactNode }) {
  return (
    <div className="page-head">
      <div className="wrap">
        <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 32px", alignItems: "center", justifyContent: "space-between" }}>
          <h1 className="sign page-title">{title}</h1>
          {end}
        </div>
        {children && <p className="lede">{children}</p>}
        {controls && <div className="controls">{controls}</div>}
      </div>
    </div>
  );
}

export function SectionHead({ title, children, id }: { title: ReactNode; children?: ReactNode; id?: string }) {
  return (
    <div className="section-head">
      <h2 className="h2" id={id}>{title}</h2>
      {children && <p className="body">{children}</p>}
    </div>
  );
}

/** A caveat or an explanation. `caution` is for things that change how far to trust a number. */
export function Note({ tone = "info", title, children }: { tone?: "info" | "caution"; title: ReactNode; children?: ReactNode }) {
  return <Banner status={tone === "caution" ? "warning" : "info"} title={title} description={children} />;
}

/** A small square of a group's paint, with the group's name. The name carries the meaning; the paint is a aid. */
export function Chip({ group, children, tone }: { group?: string; children: ReactNode; tone?: "warn" | "clear" }) {
  const paint = group ? GROUP_PAINT[group] : undefined;
  return <span className={`chip${tone ? ` ${tone}` : ""}`} style={paint ? ({ "--paint": `var(--sw-paint-${paint})` } as CSSProperties) : undefined}>{children}</span>;
}

/* ------------------------------------------------------------------ stamp and verdict */
export function Stamp({ year, by, delay = 0 }: { year: number | null; by?: number; delay?: number }) {
  if (year == null) return <span className="stamp notyet" style={{ animationDelay: `${delay}ms` }}>{by ? `Not recorded by ${by}` : "Not recorded"}</span>;
  return <span className="stamp" style={{ animationDelay: `${delay}ms` }}>Arrived {year}</span>;
}

export function Verdict({ result }: { result: "PASS" | "FAIL" }) {
  return (
    <span className={`verdict ${result === "PASS" ? "pass" : "fail"}`} role="img" aria-label={`Pre-registered test: ${result}`}>
      <Icon icon={result === "PASS" ? "check" : "warning"} size="sm" color="inherit" />
      {result === "PASS" ? "Passed" : "Failed"}
    </span>
  );
}

/* ------------------------------------------------------------------ charts that count in squares */
export type Series = "graph" | "neighbour" | "size" | "partial" | "chance";

/** One row per method; every square is one unit. `slots` draws the empty places up to a known total. */
export function Tally({ rows, slots, decimals }: { rows: { label: string; value: number; series: Series }[]; slots?: number; decimals?: number }) {
  return (
    <div className="tally">
      {rows.map((r) => {
        const full = Math.floor(r.value + 1e-9);
        const part = r.value - full;
        return (
          <div className="tally-row" key={r.label}>
            <span>{r.label}</span>
            <span className={`units fill-${r.series}${slots != null ? " slots" : ""}`} style={slots != null ? ({ "--slots": slots } as CSSProperties) : undefined} aria-hidden="true">
              {Array.from({ length: full }, (_, i) => <i className="unit" key={i} style={{ "--i": i } as CSSProperties} />)}
              {part > 0.02 && <i className="unit part" style={{ "--part": `${Math.round(part * 100)}%`, "--i": full } as CSSProperties} />}
              {slots != null && Array.from({ length: Math.max(0, slots - full - (part > 0.02 ? 1 : 0)) }, (_, i) => <i className="unit empty" key={`e${i}`} />)}
            </span>
            <span className="tally-val">{decimals != null ? r.value.toFixed(decimals) : Number.isInteger(r.value) ? r.value : r.value.toFixed(2)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Intervals({ rows }: { rows: { label: string; mean: number; lo: number; hi: number; series: Series }[] }) {
  const max = Math.max(...rows.map((r) => r.hi)) * 1.05;
  return (
    <div className="tally" role="img" aria-label={rows.map((r) => `${r.label} ${r.mean.toFixed(2)}, 95% interval ${r.lo.toFixed(2)} to ${r.hi.toFixed(2)}`).join("; ")}>
      {rows.map((r) => (
        <div className="tally-row" key={r.label}>
          <span>{r.label}</span>
          <span className={`ci-track fill-${r.series}`}>
            <i className="ci-range" style={{ left: `${(r.lo / max) * 100}%`, width: `${((r.hi - r.lo) / max) * 100}%` }} />
            <i className="ci-dot" style={{ left: `${(r.mean / max) * 100}%` }} />
          </span>
          <span className="tally-val">{r.mean.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ loader */
const STEPS: [string[], string][] = [
  [["manifest", "open"], "Opening browser storage"],
  [["download"], "Downloading 79,621 first records"],
  [["places", "species"], "Building the graph in Relate"],
  [["indexes", "routes"], "Indexing names, spreads and places"],
];

/** The first visit: Relate builds the graph in this tab. Shows each step, so the wait reads as progress. */
export function Loader({ title = "Getting the records ready" }: { title?: string }) {
  const { stage, error } = useEngine();
  const at = STEPS.findIndex(([s]) => s.includes(stage.stage));
  return (
    <div className="loader-card" role="status" aria-live="polite">
      <Pip mood={error ? "concerned" : "searching"} size={88} />
      <h2 className="h3">{error ? "Relate could not start" : title}</h2>
      {error ? (
        <Note tone="caution" title="The graph engine failed">{error}</Note>
      ) : (
        <>
          <ol className="load-steps">
            {STEPS.map(([, label], i) => (
              <li key={label} data-state={at > i || stage.stage === "ready" ? "done" : at === i ? "now" : "next"}>{label}</li>
            ))}
          </ol>
          <div style={{ width: "100%" }}><ProgressBar label={stage.label} value={Math.round(stage.pct * 100)} max={100} /></div>
          <p className="small quiet" style={{ margin: 0 }}>First visit only. Your browser keeps the graph, so next time this page opens at once. Nothing you do here leaves this tab.</p>
          <p className="small loader-aside">While you wait: most of these species travelled with people, in cargo, soil, plants for sale or the water ships carry. Each record is the year one was first written down in a new place.</p>
        </>
      )}
    </div>
  );
}
