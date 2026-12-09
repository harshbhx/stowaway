// The shape of the graph in this tab, with live counts from Relate: every label and relationship type,
// counted by Cypher when the page opens. Routes load per capsule, so their count grows as years are opened.
import { useEffect, useState } from "react";
import { engine, useEngine } from "../engine/client";

type Counts = { labels: Record<string, number>; rels: Record<string, number> };

export function SchemaView() {
  const { info } = useEngine();
  const [c, setC] = useState<Counts | null>(null);
  useEffect(() => {
    if (!info) return;
    let live = true;
    Promise.all([
      engine.cypher<{ label: string; n: number }>("MATCH (n) RETURN labels(n)[0] AS label, count(*) AS n"),
      engine.cypher<{ type: string; n: number }>("MATCH ()-[r]->() RETURN type(r) AS type, count(*) AS n"),
    ])
      .then(([l, r]) => live && setC({ labels: Object.fromEntries(l.rows.map((x) => [x.label, x.n])), rels: Object.fromEntries(r.rows.map((x) => [x.type, x.n])) }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [info]);
  const n = (v?: number) => (!c ? "…" : (v ?? 0).toLocaleString());
  const L = c?.labels ?? {};
  const R = c?.rels ?? {};
  const node = (x: number, y: number, label: string, paint: string) => (
    <g transform={`translate(${x} ${y})`} className="sv-node">
      <circle r={46} style={{ fill: `var(--sw-paint-${paint})` }} />
      <text y={-2} textAnchor="middle" className="sv-label">{label}</text>
      <text y={18} textAnchor="middle" className="sv-count">{n(L[label])}</text>
    </g>
  );
  const edge = (d: string, label: string, lx: number, ly: number, props = "") => (
    <g className="sv-edge">
      <path d={d} markerEnd="url(#sv-arrow)" />
      <text x={lx} y={ly} textAnchor="middle" className="sv-type">:{label}</text>
      <text x={lx} y={ly + 17} textAnchor="middle" className="sv-props">{props}{props ? ", " : ""}{n(R[label])}{label === "ROUTE" || label === "SEEN_IN" ? " loaded" : ""}</text>
    </g>
  );
  return (
    <figure className="sv">
      <div className="scroll-x" tabIndex={0}>
        <svg viewBox="0 0 1000 330" role="img" aria-label={`The graph in this tab: ${Object.entries(L).map(([k, v]) => `${v} ${k} nodes`).join(", ")}; ${Object.entries(R).map(([k, v]) => `${v} ${k} relationships`).join(", ")}`}>
          <defs>
            <marker id="sv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="sv-head" /></marker>
          </defs>
          {edge("M178 150 C 300 110, 380 110, 452 140", "RECORDED_IN", 315, 96, "{year}")}
          {edge("M178 176 C 300 222, 380 222, 452 190", "SEEN_IN", 315, 236, "{records}")}
          {edge("M548 165 L 768 165", "IN", 658, 136)}
          {edge("M478 124 C 440 20, 560 20, 522 124", "ROUTE", 500, 30, "{asOf, group, q}")}
          {node(132, 165, "Taxon", "orange")}
          {node(500, 165, "Region", "blue")}
          {node(816, 165, "Subregion", "teal")}
          <text x={500} y={300} textAnchor="middle" className="sv-props">Counted by Relate in this tab. Routes load one capsule at a time; GBIF's SEEN_IN loads with Today's lists.</text>
        </svg>
      </div>
    </figure>
  );
}
