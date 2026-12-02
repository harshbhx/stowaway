import { useState, type ReactNode } from "react";
import { useEngine } from "../engine/client";
import type { QueryResult } from "../engine/types";

/* ------------------------------------------------------------------ icons */
const paths: Record<string, string> = {
  info: "M12 8h.01M11 12h1v5h1M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
  caution: "M12 9v4m0 4h.01M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z",
  copy: "M8 8h11v13H8zM5 16H4V3h12v1",
  file: "M14 3H6v18h12V7zM14 3v4h4",
  globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.3-4.3",
  route: "M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h6M18 9v6a4 4 0 0 1-4 4H8",
  lock: "M6 11h12v10H6zM8 11V7a4 4 0 1 1 8 0v4",
  bolt: "M13 3 4 14h7l-1 7 9-11h-7z",
  vector: "M4 20 20 4M4 20h6M4 20v-6M14 4h6v6",
  pin: "M12 21s-7-6.1-7-11a7 7 0 1 1 14 0c0 4.9-7 11-7 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  agent: "M9 3h6M12 3v3M5 8h14v11H5zM9 13h.01M15 13h.01M9 17h6",
  sun: "M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m0-11.4L4.9 4.9m14.2 14.2-1.4-1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  check: "M5 12l5 5L20 7",
  layers: "M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 18l10 5 10-5",
};
export function Icon({ name, size = 18, label }: { name: keyof typeof paths | string; size?: number; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}>
      <path d={paths[name] ?? paths.info} />
    </svg>
  );
}

/* ------------------------------------------------------------------ note */
export function Note({ tone = "info", children }: { tone?: "info" | "caution"; children: ReactNode }) {
  return (
    <div className={`note ${tone}`} role={tone === "caution" ? "note" : undefined}>
      <Icon name={tone === "caution" ? "caution" : "info"} />
      <div>{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ stamp */
export function Stamp({ year, by, delay = 0 }: { year: number | null; by?: number; delay?: number }) {
  if (year == null) return <span className="stamp notyet">{by ? `not recorded by ${by}` : "not recorded"}</span>;
  return (
    <span className="stamp" style={{ animationDelay: `${delay}ms` }} aria-label={`Arrived ${year}`}>
      ARRIVED {year}
    </span>
  );
}

export function Verdict({ result }: { result: "PASS" | "FAIL" }) {
  return (
    <span className={`verdict ${result === "PASS" ? "pass" : "fail"}`}>
      <Icon name={result === "PASS" ? "check" : "caution"} size={26} />
      {result}
    </span>
  );
}

/* ------------------------------------------------------------------ cypher */
const KW = /\b(MATCH|OPTIONAL|WHERE|WITH|RETURN|ORDER BY|ORDER|BY|LIMIT|UNWIND|CREATE|DELETE|SET|CALL|YIELD|AS|AND|OR|NOT|EXISTS|IS|NULL|IN|CASE|WHEN|THEN|ELSE|END|DISTINCT|DESC|ASC|SEARCH|SCORE|FOR|VECTOR|INDEX|collect|count|sum|min|max|log|exp|round|point|distance)\b/g;
export function highlight(code: string): string {
  const esc = code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return esc
    .split("\n")
    .map((line) => {
      const i = line.indexOf("//");
      const body = i >= 0 ? line.slice(0, i) : line;
      const cm = i >= 0 ? `<span class="cm">${line.slice(i)}</span>` : "";
      return (
        body
          .replace(/('[^']*')/g, '<span class="st">$1</span>')
          .replace(/(\$[A-Za-z_]+)/g, '<span class="pm">$1</span>')
          .replace(KW, '<span class="kw">$1</span>') + cm
      );
    })
    .join("\n");
}

export function CypherBlock({ code, label = "Cypher" }: { code: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="stack gap-8">
      <div className="row gap-8" style={{ justifyContent: "space-between" }}>
        <span className="label">{label}</span>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => navigator.clipboard?.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })}
        >
          <Icon name={copied ? "check" : "copy"} size={16} /> {copied ? "Copied" : "Copy query"}
        </button>
      </div>
      <pre className="code" dangerouslySetInnerHTML={{ __html: highlight(code.trim()) }} />
    </div>
  );
}

/* ------------------------------------------------------------------ engine strip */
export function EngineStrip({ result, extra }: { result: QueryResult | null; extra?: string }) {
  if (!result) return null;
  const params = Object.entries(result.params)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `$${k}=${Array.isArray(v) ? `[${v.length}]` : JSON.stringify(v)}`)
    .join("  ");
  return (
    <details className="strip">
      <summary>
        <span className="chip live"><span className="dot" /> Relate, in this tab</span>
        <span className="mono">queries/{result.name}.cypher</span>
        <span className="num muted">{result.rows.length} rows</span>
        <span className="num muted">{result.ms.toFixed(0)} ms</span>
        {extra && <span className="muted">{extra}</span>}
        <span className="muted" style={{ marginLeft: "auto" }}>Show the query</span>
      </summary>
      <div className="stack gap-8" style={{ padding: 14 }}>
        <span className="mono muted" style={{ fontSize: 12, wordBreak: "break-all" }}>{params}</span>
        <pre className="code" dangerouslySetInnerHTML={{ __html: highlight(result.query.trim()) }} />
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ engine chip and loader */
export function EngineChip() {
  const { info, stage, error } = useEngine();
  if (error) return <span className="chip" title={error}><span className="dot" style={{ background: "var(--accent)" }} /> Relate failed to start</span>;
  if (!info) return <span className="chip" aria-live="polite"><span className="dot" /> Loading the graph {Math.round(stage.pct * 100)}%</span>;
  return (
    <span className="chip live" title={`Relate ${info.version} · ${info.storage} · ${info.nodes.toLocaleString()} nodes · ${info.relationships.toLocaleString()} relationships`}>
      <span className="dot" /> <span className="chip-long">Relate {info.version} · </span>{info.nodes.toLocaleString()} nodes<span className="chip-long"> in this tab</span>
    </span>
  );
}

export function Loader({ title = "Loading the graph into this tab" }: { title?: string }) {
  const { stage, error } = useEngine();
  return (
    <div className="loader panel" role="status" aria-live="polite">
      <img src="/brand/gif/mark-peek.gif" alt="" width={120} height={120} />
      <h3>{error ? "Relate could not start" : title}</h3>
      {error ? (
        <Note tone="caution">{error}</Note>
      ) : (
        <>
          <div className="progress" aria-hidden="true"><i style={{ width: `${Math.round(stage.pct * 100)}%` }} /></div>
          <p className="muted">{stage.label}</p>
          <p className="muted" style={{ fontSize: 14, maxWidth: 440 }}>
            The first visit downloads 79,621 first sightings and builds the graph with Relate's WebAssembly build. Your browser keeps it, so the next visit opens straight away.
          </p>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ tally */
export function Tally({ rows, max }: { rows: { label: string; value: number; color: string; dashed?: boolean }[]; max: number }) {
  return (
    <div className="tally">
      {rows.map((r) => (
        <div className="tally-row" key={r.label}>
          <span>{r.label}</span>
          <span className="tally-bar">
            <i style={{ width: `${Math.max(2, (r.value / Math.max(max, 1e-9)) * 100)}%`, background: r.dashed ? `repeating-linear-gradient(90deg, ${r.color} 0 6px, transparent 6px 10px)` : r.color }} />
          </span>
          <span className="num" style={{ textAlign: "right" }}>{Number.isInteger(r.value) ? r.value : r.value.toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
}
