// The proof, in parts the start page and the judges' page share: Spain's insect list made in 2000 with what
// really arrived, the graded hit rates, and the ledger of Relate features.
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { engine, useEngine } from "../engine/client";
import type { WatchRow } from "../engine/types";
import type { Scorecard } from "../lib/data";
import { Chip, Stamp, Tally } from "./kit";
import { BoardCols, GROUP_NAME } from "./WatchCard";

const SPAIN = 80;

/** The live board under the hero: Spain's insects as forecast with records up to 2000, then what really arrived. */
export function HeroBoard() {
  const { info, stage } = useEngine();
  const [rows, setRows] = useState<WatchRow[] | null>(null);
  const [arrived, setArrived] = useState<Map<number, number> | null>(null);
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!info) return;
    let live = true;
    (async () => {
      await engine.routes(2000);
      const wl = await engine.query<WatchRow>("watchlist", { place: SPAIN, asOf: 2000, limit: 20, group: "insects", fine: null });
      const top = wl.rows.filter((r) => !r.possiblyNative).slice(0, 5);
      if (!live) return;
      setRows(top);
      setMs(wl.ms);
      await new Promise((r) => setTimeout(r, 1500));
      const rev = await engine.query<{ id: number; arrived: number }>("reveal", { place: SPAIN, asOf: 2000, ids: top.map((r) => r.id) });
      if (live) setArrived(new Map(rev.rows.map((r) => [r.id, r.arrived])));
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [info]);
  const max = rows?.[0]?.score ?? 1;

  return (
    <section className="board" aria-labelledby="hero-board">
      <div className="board-head">
        <div className="board-title">
          <h3 id="hero-board">Spain's insect list, made with records up to 2000</h3>
          <p className="board-sub">
            The same query, run on the graph as it stood at the end of 2000: the five insects most likely to be recorded in Spain next. {arrived ? "The green marks are what was recorded there by 2010." : "Then the next ten years are opened."}
          </p>
        </div>
        <Button size="sm" label="Open this list" href="/watch?place=80&year=2000&group=insects" />
      </div>
      <BoardCols />
      <div aria-live="polite">
        {!rows ? (
          <div style={{ padding: 16, display: "grid", gap: 8 }}>
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={52} index={i} />)}
            <span className="small quiet">{info ? "Asking the graph" : stage.label}</span>
          </div>
        ) : (
          <ol className="cards">
            {rows.map((r, i) => {
              const top = [...r.via].sort((a, b) => b.q - a.q).slice(0, 3);
              return (
                <li key={r.id}>
                  <div className="brow static">
                    <span className="brank">{i + 1}</span>
                    <span>
                      <span className="bname sci">{r.name}</span>
                      {r.common && <span className="bcommon">{r.common}</span>}
                      <span className="bmeta"><Chip group={r.group}>{r.fine || GROUP_NAME[r.group]}</Chip><span>in {r.spread} {r.spread === 1 ? "place" : "places"}</span></span>
                    </span>
                    <span className="bfrom">{top.map((v, k) => <span key={v.placeId}>{k > 0 && (k === top.length - 1 ? " and " : ", ")}<b>{v.place}</b></span>)}</span>
                    <span className="bodds">
                      <span className="scorebar" aria-hidden="true"><i style={{ width: `${Math.max(4, (r.score / max) * 100)}%` }} /></span>
                      <span className="num">score {r.score.toFixed(3)}</span>
                    </span>
                    <span className="bout">{arrived && <Stamp year={arrived.get(r.id) ?? null} by={2010} delay={i * 140} />}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      {rows && (
        <p className="small quiet" style={{ margin: 0, padding: "12px clamp(16px, 2vw, 24px)", borderTop: "1px solid var(--line)" }}>
          Asked of Relate in this tab: <code>queries/watchlist.cypher</code> answered in {ms.toFixed(0)} ms. No server was involved.
        </p>
      )}
    </section>
  );
}

export const LEDGER: [string, string, string][] = [
  ["Single-file store", "The whole graph is one 7.6 MB file anyone can open. Sealed capsules for 1980 to 2010 hold nothing after their year.", "data/stowaway.rl"],
  ["Cypher", "Routes are learned and species are ranked by queries running inside Relate; each capsule learns from its own records.", "queries/learn/*.cypher"],
  ["WebAssembly and OPFS", "This site rebuilds the same graph in a worker and keeps it in browser storage. No server, no account.", "@relate/relate-wasm"],
  ["Full-text index", "Find a species by its scientific or common name.", "search_species.cypher"],
  ["Vector index", "Find species whose spread across the world looks like another's.", "spreads_like.cypher"],
  ["Point index", "What is already within 800 km of your border.", "near_border.cypher"],
  ["Transactions", "The what-if writes a sighting, re-scores and removes it inside one statement.", "whatif.cypher"],
  ["Agent tools", "Ask STOWAWAY: an agent answers in plain words by calling 13 tools on the graph in this tab, and shows every query. It can act too: a what-if, a shortlist, a CSV.", "src/agent/registry.ts"],
  ["MCP servers", "The same tools for Claude Code, Claude Desktop or Cursor; and Relate's own read-only MCP server on a sealed capsule, for an agent that can't see the future.", "agent/*.mcp.json"],
];

export function Graded({ y }: { y: Scorecard["years"][string] }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <h3 className="h3">Made with records up to {y.year}, graded on {y.window[0]} to {y.window[1]}</h3>
      <Tally
        decimals={2}
        rows={[
          { label: "Route graph", value: y.relate.p100, series: "graph" },
          { label: "Neighbour rule", value: y.methods.neighbour.p100, series: "neighbour" },
          { label: "Size rule", value: y.methods.size.p100, series: "size" },
          { label: "Chance", value: y.chance_per_100, series: "chance" },
        ]}
      />
    </div>
  );
}

export function RelateLedger() {
  return (
    <table className="ledger">
      <thead><tr><th scope="col">Relate feature</th><th scope="col">What STOWAWAY does with it</th><th scope="col">Where</th></tr></thead>
      <tbody>
        {LEDGER.map(([feature, use, where]) => (
          <tr key={feature}><td>{feature}</td><td>{use}</td><td><code>{where}</code></td></tr>
        ))}
      </tbody>
    </table>
  );
}
