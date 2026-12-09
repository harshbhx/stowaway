// The Plan view of a query result: Relate's own plan (relate.plan/v1) for the query, profiled in this tab. Each operator
// with the index it uses, the rows Relate estimated and the rows it found, db hits and time, under one line that says
// how long Relate took and where. The numbers are Relate's; engine/plan.ts reads them and adds them up.
import { Fragment, useEffect, useId, useState } from "react";
import { engine } from "../../engine/client";
import { fmtMs, indexOf, isFused, isScan, summarize, type PlanNode } from "../../engine/plan";
import type { Params, ProfiledResult } from "../../engine/types";
import "./plan.css";

type State = { key: string; result: ProfiledResult | null; error: string | null };

// A profiled plan is kept for the visit, so going back to the tab shows it at once, in the same place.
const kept = new Map<string, ProfiledResult>();
const keyOf = (query: string, params: Params) => `${query}\u0000${JSON.stringify(params)}`;
const n0 = (n: number) => n.toLocaleString("en");

export function PlanView({ query, params }: { query: string; params: Params }) {
  const key = keyOf(query, params);
  const [s, setS] = useState<State>(() => ({ key, result: kept.get(key) ?? null, error: null }));
  useEffect(() => {
    if (kept.has(key)) {
      setS({ key, result: kept.get(key)!, error: null });
      return;
    }
    let live = true;
    setS((p) => ({ key, result: p.key === key ? p.result : null, error: null }));
    engine.profile(query, params).then(
      (result) => {
        if (kept.size > 24) kept.delete(kept.keys().next().value as string);
        kept.set(key, result);
        if (live) setS({ key, result, error: null });
      },
      (e: Error) => live && setS({ key, result: null, error: e.message }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const r = s.key === key ? s.result : null;
  if (s.error && s.key === key) return <p className="pl-state" role="alert">Relate could not profile this query: {s.error}</p>;
  if (!r) {
    return (
      <div className="pl" aria-busy="true">
        <p className="pl-state" role="status">Relate is profiling the query in this tab…</p>
        <div className="pl-skel" aria-hidden="true" />
      </div>
    );
  }
  return <Plan result={r} />;
}

function Plan({ result }: { result: ProfiledResult }) {
  const { plan, timing } = result;
  const sum = summarize(plan, timing);
  const max = Math.max(0, ...flat(plan.root).map((n) => n.actual?.time_ms ?? 0));
  const parts = [
    { k: "parse", ms: sum.parseMs },
    { k: "plan", ms: sum.planMs },
    { k: "execute", ms: sum.executeMs },
  ];
  // a POINT index seek is reported as a label scan (relatedb/relate#1449): say so rather than hide it
  const pointScan = flat(plan.root).some(isScan) && /\bpoint\s*[.(]/i.test(plan.statement);
  const total = parts.reduce((a, p) => a + p.ms, 0) || 1;
  return (
    <div className="pl">
      <div className="pl-sum">
        <p className="pl-line">{sum.text}</p>
        <div className="pl-split" role="img" aria-label={`Where the time went: ${parts.map((p) => `${p.k} ${fmtMs(p.ms)} ms`).join(", ")}`}>
          {parts.map((p) => (
            <span key={p.k} className={`pl-seg ${p.k}`} style={{ flexGrow: Math.max(p.ms / total, 0.012) }} />
          ))}
        </div>
        <p className="pl-fine">
          Profiled in this tab, so this is a second run of the query and its times include the cost of measuring. Relate's plan, as it reports it: operators run bottom to top, and each hands its rows up.
        </p>
        {pointScan && (
          <p className="pl-fine">
            This query filters on a point. Relate can report a seek on a POINT index as a label scan, with notices that do not apply; that is a{" "}
            <a href="https://github.com/relatedb/relate/issues/1449" target="_blank" rel="noreferrer">known upstream issue (relatedb/relate#1449)</a>, shown here as Relate reports it.
          </p>
        )}
      </div>
      <div className="scroll-x" tabIndex={0}>
        <div className="pl-grid" role="group" aria-label="Operators in Relate's plan">
          <div className="pl-head" aria-hidden="true">
            <span>Operator</span>
            <span>Est. rows</span>
            <span>Rows</span>
            <span>DB hits</span>
            <span>Time</span>
          </div>
          <ul className="pl-tree">
            <Op node={plan.root} depth={0} max={max} />
          </ul>
        </div>
      </div>
    </div>
  );
}

const flat = (n: PlanNode): PlanNode[] => [n, ...n.children.flatMap(flat)];

function Op({ node, depth, max }: { node: PlanNode; depth: number; max: number }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const ix = indexOf(node);
  const a = node.actual;
  const steps = node.children.filter(isFused);
  const below = node.children.filter((c) => !isFused(c));
  const facts = a
    ? ([
        ["Time in this operator", `${fmtMs(a.time_ms)} ms`],
        ["Time with everything under it", `${fmtMs(a.total_time_ms)} ms`],
        ["Index seek time", a.seek_ms ? `${fmtMs(a.seek_ms)} ms` : null],
        ["Relationship walk time", a.walk_ms ? `${fmtMs(a.walk_ms)} ms` : null],
        ["Node reads", a.node_reads ? n0(a.node_reads) : null],
        ["Neighbour walks", a.neighbor_walks ? n0(a.neighbor_walks) : null],
        ["Hops", a.hops ? n0(a.hops) : null],
        ["Loops", a.loops ? n0(a.loops) : null],
        ["Memory", a.memory_bytes ? `${n0(a.memory_bytes)} bytes` : null],
      ] as [string, string | null][]).filter(([, v]) => v !== null)
    : [];
  return (
    <li className="pl-item" style={{ "--depth": depth } as React.CSSProperties}>
      <button type="button" className="pl-row" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="pl-name">
          <span className="pl-op">{node.operator}</span>
          {ix && (
            <span className="pl-chip index" title={`${ix.kind} index ${ix.target}${ix.predicate ? ` where ${ix.predicate}` : ""}`}>
              {ix.kind.toLowerCase()} index {ix.target}
              {ix.predicate ? <b> {ix.predicate}</b> : null}
            </span>
          )}
          {isScan(node) && <span className="pl-chip scan">reads every {node.details.match(/:(\w+)/)?.[1] ?? "node"}</span>}
          <span className="pl-details">{node.details}</span>
        </span>
        <span className="pl-num">{node.estimated_rows === null ? "–" : n0(node.estimated_rows)}</span>
        <span className="pl-num">{a ? n0(a.rows) : "–"}</span>
        <span className="pl-num">{a ? n0(a.db_hits) : "–"}</span>
        <span className="pl-num pl-time">
          {a ? `${fmtMs(a.time_ms)} ms` : "–"}
          <i className="pl-bar" style={{ width: a && max ? `${Math.max(2, (a.time_ms / max) * 100)}%` : 0 }} />
        </span>
      </button>
      <div id={id} className="pl-more" hidden={!open}>
        {node.estimate_provenance && <p>Estimate: {node.estimate_provenance} by Relate.</p>}
        {facts.length ? (
          <dl>
            {facts.map(([k, v]) => (
              <Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </Fragment>
            ))}
          </dl>
        ) : (
          <p>No per-operator measures: {a ? "none were recorded." : "this operator runs inside another, or the plan was not profiled."}</p>
        )}
      </div>
      {steps.length > 0 && (
        <ul className="pl-steps" aria-label={`Steps fused into ${node.operator}`}>
          {steps.map((c, i) => {
            const cx = indexOf(c);
            return (
              <li key={i}>
                <span className="pl-fuse">fused</span>
                <span className="pl-op">{c.operator}</span>
                {cx && <span className="pl-chip index">{cx.kind.toLowerCase()} index {cx.target}</span>}
                {c.estimated_rows !== null && <span className="pl-est">est {n0(c.estimated_rows)}</span>}
                <span className="pl-details">{c.details}</span>
              </li>
            );
          })}
        </ul>
      )}
      {below.length > 0 && (
        <ul className="pl-tree">
          {below.map((c, i) => (
            <Op key={i} node={c} depth={depth + 1} max={max} />
          ))}
        </ul>
      )}
    </li>
  );
}
