// A query's answer drawn as a graph, the way Neo4j Browser draws one: every node and relationship the rows carry,
// laid out by a force simulation you can drag, zoom and pan, coloured by label with a legend, and an inspector for
// whatever you pick. Keyboard: the drawing is one tab stop; arrow keys move between nodes, Enter shows one, Shift with
// an arrow moves it, + and - zoom, 0 fits. A text summary is read out instead of the picture. Under reduced motion
// the layout is worked out before it is shown, and a dragged node moves alone.
import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type SVGProps } from "react";
import { useReducedMotion } from "motion/react";
import { bounds, Simulation, type SimNode } from "./layout";
import { paints, short, showValue, type DrawGraph, type GNode, type GRel, type Paint } from "./model";

type Pick = { kind: "node"; id: number } | { kind: "rel"; id: number } | null;
type View = { x: number; y: number; k: number };

const glyph = (d: string) =>
  function Glyph(props: SVGProps<SVGSVGElement>) {
    return (
      <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
        <path d={d} />
      </svg>
    );
  };
const ZoomIn = glyph("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5M11 8v6M8 11h6");
const ZoomOut = glyph("M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5M8 11h6");
const Fit = glyph("M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5");

const radius = (n: GNode) => 15 + Math.min(13, 3.2 * Math.sqrt(n.degree));
const K_MIN = 0.15;
const K_MAX = 4;

export function ResultGraph({ graph, actions }: { graph: DrawGraph; actions?: React.ReactNode }) {
  const still = useReducedMotion() ?? false;
  const uid = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [W, setW] = useState(800);
  const H = W < 640 ? 400 : 540;
  const [, redraw] = useState(0);
  const [view, setView] = useState<View>({ x: W / 2, y: H / 2, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [pick, setPick] = useState<Pick>(null);
  const [active, setActive] = useState(0);
  const touched = useRef(false); // the person has zoomed, panned or dragged: stop fitting for them
  const nodeEls = useRef<(SVGGElement | null)[]>([]);

  const index = useMemo(() => new Map(graph.nodes.map((n, i) => [n.id, i])), [graph]);
  const colour = useMemo(() => paints(graph.nodes.map((n) => n.label)), [graph]);

  // the simulation: one per graph; positions live in it and each frame redraws from them
  const sim = useMemo(() => {
    const nodes: SimNode[] = graph.nodes.map((n) => ({ x: 0, y: 0, vx: 0, vy: 0, r: radius(n), fx: null, fy: null }));
    const links = graph.rels.map((r) => ({ s: index.get(r.source)!, t: index.get(r.target)! }));
    const s = new Simulation(nodes, links);
    // start most of the way settled, so the first frame is already a picture, not a knot
    if (still) s.settle();
    else s.tick(Math.min(160, Math.round(36000 / Math.max(nodes.length, 60))));
    return s;
  }, [graph, index, still]);

  const looped = useMemo(() => [...new Set(graph.rels.filter((r) => r.source === r.target).map((r) => index.get(r.source)!))], [graph, index]);
  const fit = useCallback(
    (w = W, h = H) => {
      const b = bounds(sim.nodes, 30);
      // a loop (a relationship from a node to itself) and its type stand above the node
      for (const i of looped) b.y0 = Math.min(b.y0, sim.nodes[i].y - sim.nodes[i].r - 64);
      // a caption can be wider than its node
      sim.nodes.forEach((n, i) => {
        const half = short(graph.nodes[i].caption).length * 3.8;
        b.x0 = Math.min(b.x0, n.x - half - 12);
        b.x1 = Math.max(b.x1, n.x + half + 12);
      });
      const k = Math.max(K_MIN, Math.min(1.4, w / (b.x1 - b.x0), h / (b.y1 - b.y0)));
      setView({ k, x: w / 2 - ((b.x0 + b.x1) / 2) * k, y: h / 2 - ((b.y0 + b.y1) / 2) * k });
    },
    [sim, W, H, looped, graph],
  );
  // the animation loop below runs across renders, so it fits with the latest size through this
  const fitNow = useRef(fit);
  fitNow.current = fit;

  // a new graph: forget the last one's picks and fit it
  useEffect(() => {
    touched.current = false;
    setPick(null);
    setActive(0);
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim]);

  // the width it has to draw in
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width);
      if (w > 0) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!touched.current) fit(W, H);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W]);

  // animation: a few ticks a frame until the layout cools; fits as it goes until the person takes over
  const running = useRef(false);
  const loop = useCallback(() => {
    if (running.current || still) return;
    running.current = true;
    const step = () => {
      sim.tick(2);
      if (!touched.current) fitNow.current();
      else redraw((f) => f + 1);
      if (sim.settled) {
        running.current = false;
        redraw((f) => f + 1);
        return;
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [sim, still]);
  useEffect(() => {
    loop();
  }, [loop]);

  /* -------------------------------------------------------------- zoom and pan */
  const zoomBy = useCallback((f: number, cx?: number, cy?: number) => {
    touched.current = true;
    const v = viewRef.current;
    const k = Math.max(K_MIN, Math.min(K_MAX, v.k * f));
    const px = cx ?? W / 2;
    const py = cy ?? H / 2;
    setView({ k, x: px - ((px - v.x) * k) / v.k, y: py - ((py - v.y) * k) / v.k });
  }, [W, H]);

  // Ctrl (or ⌘) with the wheel zooms, as a trackpad pinch does; a plain wheel scrolls the page past the drawing
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomBy(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  const toGraph = (clientX: number, clientY: number) => {
    const r = svg.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - r.left - v.x) / v.k, y: (clientY - r.top - v.y) / v.k };
  };

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { kind: "drag"; i: number; moved: boolean; x0: number; y0: number }
    | { kind: "pan"; moved: boolean; x0: number; y0: number; v: View }
    | { kind: "pinch"; d0: number; v: View; cx: number; cy: number }
    | null
  >(null);

  const onNodeDown = (e: ReactPointerEvent, i: number) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current = { kind: "drag", i, moved: false, x0: e.clientX, y0: e.clientY };
    setActive(i);
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    svg.current?.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const r = svg.current!.getBoundingClientRect();
      gesture.current = { kind: "pinch", d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, v: viewRef.current, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top };
      return;
    }
    gesture.current = { kind: "pan", moved: false, x0: e.clientX, y0: e.clientY, v: viewRef.current };
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.kind === "drag") {
      if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 4) return;
      g.moved = true;
      touched.current = true;
      const p = toGraph(e.clientX, e.clientY);
      const n = sim.nodes[g.i];
      n.fx = n.x = p.x;
      n.fy = n.y = p.y;
      if (still) redraw((f) => f + 1);
      else {
        sim.reheat(0.25);
        loop();
      }
    } else if (g.kind === "pan") {
      const dx = e.clientX - g.x0;
      const dy = e.clientY - g.y0;
      if (!g.moved && Math.hypot(dx, dy) < 4) return;
      g.moved = true;
      touched.current = true;
      setView({ ...g.v, x: g.v.x + dx, y: g.v.y + dy });
    } else if (g.kind === "pinch" && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const f = Math.hypot(a.x - b.x, a.y - b.y) / g.d0;
      const k = Math.max(K_MIN, Math.min(K_MAX, g.v.k * f));
      touched.current = true;
      setView({ k, x: g.cx - ((g.cx - g.v.x) * k) / g.v.k, y: g.cy - ((g.cy - g.v.y) * k) / g.v.k });
    }
  };

  const onUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch") {
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    gesture.current = null;
    if (g.kind === "drag") {
      sim.cool();
      if (!g.moved) {
        const id = graph.nodes[g.i].id;
        setPick((p) => (p?.kind === "node" && p.id === id ? null : { kind: "node", id }));
      }
    } else if (g.kind === "pan" && !g.moved) {
      // a click on the empty canvas lets go of the pick, unless it landed on a relationship (it picks that)
      const rel = (e.target as Element).closest?.("[data-rel]");
      setPick(rel ? { kind: "rel", id: Number(rel.getAttribute("data-rel")) } : null);
    }
  };

  /* -------------------------------------------------------------- keyboard */
  const focusNode = (i: number) => {
    const n = (i + graph.nodes.length) % graph.nodes.length;
    setActive(n);
    nodeEls.current[n]?.focus();
    // keep it in sight
    const p = sim.nodes[n];
    const v = viewRef.current;
    const sx = p.x * v.k + v.x;
    const sy = p.y * v.k + v.y;
    if (sx < 30 || sx > W - 30 || sy < 30 || sy > H - 30) setView({ ...v, x: W / 2 - p.x * v.k, y: H / 2 - p.y * v.k });
  };

  const onNodeKey = (e: KeyboardEvent, i: number) => {
    const move = (dx: number, dy: number) => {
      touched.current = true;
      const n = sim.nodes[i];
      n.fx = n.x = n.x + dx;
      n.fy = n.y = n.y + dy;
      if (still) redraw((f) => f + 1);
      else {
        sim.reheat(0.2);
        loop();
        setTimeout(() => sim.cool(), 300);
      }
    };
    const arrows: Record<string, [number, number, number]> = { ArrowRight: [20, 0, 1], ArrowDown: [0, 20, 1], ArrowLeft: [-20, 0, -1], ArrowUp: [0, -20, -1] };
    const a = arrows[e.key];
    if (a) {
      e.preventDefault();
      if (e.shiftKey) move(a[0], a[1]);
      else focusNode(i + a[2]);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      focusNode(e.key === "Home" ? 0 : graph.nodes.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const id = graph.nodes[i].id;
      setPick((p) => (p?.kind === "node" && p.id === id ? null : { kind: "node", id }));
    } else if (e.key === "Escape") {
      setPick(null);
    } else if (e.key === "+" || e.key === "=") {
      zoomBy(1.25);
    } else if (e.key === "-" || e.key === "_") {
      zoomBy(0.8);
    } else if (e.key === "0") {
      touched.current = false;
      fit();
    }
  };

  /* -------------------------------------------------------------- what is lit */
  const relById = useMemo(() => new Map(graph.rels.map((r) => [r.id, r])), [graph]);
  const lit = useMemo(() => {
    if (!pick) return null;
    const nodes = new Set<number>();
    const rels = new Set<number>();
    if (pick.kind === "node") {
      nodes.add(pick.id);
      for (const r of graph.rels)
        if (r.source === pick.id || r.target === pick.id) {
          rels.add(r.id);
          nodes.add(r.source);
          nodes.add(r.target);
        }
    } else {
      const r = relById.get(pick.id);
      if (r) {
        rels.add(r.id);
        nodes.add(r.source);
        nodes.add(r.target);
      }
    }
    return { nodes, rels };
  }, [pick, graph, relById]);

  // parallel relationships between the same two nodes bend apart, as in Neo4j Browser
  const bends = useMemo(() => {
    const groups = new Map<string, GRel[]>();
    for (const r of graph.rels) {
      const key = r.source < r.target ? `${r.source}-${r.target}` : `${r.target}-${r.source}`;
      const g = groups.get(key) ?? [];
      g.push(r);
      groups.set(key, g);
    }
    const out = new Map<number, number>();
    for (const g of groups.values())
      g.forEach((r, i) => {
        const off = (i - (g.length - 1) / 2) * 24;
        out.set(r.id, r.source <= r.target ? off : -off);
      });
    return out;
  }, [graph]);

  const showCaptions = graph.nodes.length <= 90 || view.k >= 1.1;
  const showTypes = graph.rels.length <= (W < 640 ? 16 : 40) || view.k >= 1.6;

  const geometry = (r: GRel) => {
    const s = sim.nodes[index.get(r.source)!];
    const t = sim.nodes[index.get(r.target)!];
    if (s === t) {
      // a relationship from a node to itself: a loop above it
      const i = Math.abs(bends.get(r.id) ?? 0) / 24;
      const x = s.x;
      const y = s.y - s.r;
      const w = 16 + i * 8;
      const h = 34 + i * 12;
      return { d: `M${x - 6} ${y}C${x - w} ${y - h} ${x + w} ${y - h} ${x + 6} ${y - 1}`, lx: x, ly: y - h * 0.8 };
    }
    const dx = t.x - s.x;
    const dy = t.y - s.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = bends.get(r.id) ?? 0;
    const cx = (s.x + t.x) / 2 + (-dy / len) * off * 2;
    const cy = (s.y + t.y) / 2 + (dx / len) * off * 2;
    const toward = (ax: number, ay: number, bx: number, by: number, d: number) => {
      const l = Math.hypot(bx - ax, by - ay) || 1;
      return [ax + ((bx - ax) / l) * d, ay + ((by - ay) / l) * d];
    };
    const [x1, y1] = toward(s.x, s.y, cx, cy, s.r + 1);
    const [x2, y2] = toward(t.x, t.y, cx, cy, t.r + 3);
    return { d: off ? `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}` : `M${x1} ${y1}L${x2} ${y2}`, lx: 0.25 * s.x + 0.5 * cx + 0.25 * t.x, ly: 0.25 * s.y + 0.5 * cy + 0.25 * t.y };
  };

  /* -------------------------------------------------------------- words */
  const labelCounts = useMemo(() => count(graph.nodes.map((n) => n.label)), [graph]);
  const typeCounts = useMemo(() => count(graph.rels.map((r) => r.type)), [graph]);
  const hubs = useMemo(() => [...graph.nodes].sort((a, b) => b.degree - a.degree).slice(0, 3).filter((n) => n.degree > 1), [graph]);
  const summary =
    `The drawing holds ${plural(graph.nodes.length, "node")} and ${plural(graph.rels.length, "relationship")}. ` +
    `Nodes: ${[...labelCounts].map(([l, n]) => `${n} ${l}`).join(", ") || "none"}. ` +
    `Relationships: ${[...typeCounts].map(([t, n]) => `${n} ${t}`).join(", ") || "none"}. ` +
    (hubs.length ? `Most connected: ${hubs.map((n) => `${n.caption} (${n.degree})`).join(", ")}. ` : "") +
    "Use the arrow keys to move between nodes and Enter to read one.";

  const nodeById = (id: number) => graph.nodes[index.get(id)!];
  const picked = pick?.kind === "node" ? nodeById(pick.id) : null;
  const pickedRel = pick?.kind === "rel" ? relById.get(pick.id) ?? null : null;
  const ends = (r: GRel) => [nodeById(r.source), nodeById(r.target)] as const;
  const paintOf = (label: string): Paint => colour.get(label) ?? "grey";
  const v = view;

  return (
    <figure className="rg" aria-labelledby={`${uid}-cap`}>
      <figcaption id={`${uid}-cap`} className="visually-hidden">{summary}</figcaption>
      <div className="rg-bar">
        <div className="rg-tools" role="group" aria-label="Zoom">
          <button type="button" className="rg-tool" onClick={() => zoomBy(0.8)} aria-label="Zoom out" title="Zoom out (-)"><ZoomOut /></button>
          <button type="button" className="rg-tool" onClick={() => zoomBy(1.25)} aria-label="Zoom in" title="Zoom in (+)"><ZoomIn /></button>
          <button type="button" className="rg-tool" onClick={() => { touched.current = false; fit(); }} aria-label="Fit the drawing" title="Fit (0)"><Fit /></button>
        </div>
        {actions}
        <span className="rg-hint">Drag nodes or the canvas. {W < 640 ? "Pinch" : "Ctrl + scroll"} or the buttons to zoom.</span>
      </div>
      <div className="rg-body">
        <div className="rg-canvas" ref={wrap}>
          <svg
            ref={svg}
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            role="group"
            aria-label={`Graph: ${plural(graph.nodes.length, "node")}, ${plural(graph.rels.length, "relationship")}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <defs>
              <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 1L10 5L0 9z" className="rg-head" />
              </marker>
              <marker id={`${uid}-arrow-lit`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 1L10 5L0 9z" className="rg-head lit" />
              </marker>
            </defs>
            <g transform={`translate(${v.x} ${v.y}) scale(${v.k})`}>
              <g className="rg-rels">
                {graph.rels.map((r) => {
                  const { d, lx, ly } = geometry(r);
                  const on = !lit || lit.rels.has(r.id);
                  const sel = pickedRel?.id === r.id || (lit?.rels.has(r.id) ?? false);
                  return (
                    <g key={r.id} className={`rg-rel${on ? "" : " dim"}${sel ? " lit" : ""}`} data-rel={r.id}>
                      <path d={d} className="rg-hit" />
                      <path d={d} className="rg-line" markerEnd={`url(#${uid}-arrow${sel ? "-lit" : ""})`} />
                      {/* types on what is in focus: the picked relationship, or every one not dimmed while there are few */}
                      {(pickedRel?.id === r.id || (on && (lit ? lit.rels.size <= 8 || view.k >= 1.6 : showTypes))) && (
                        <text x={lx} y={ly} dy="-0.35em" textAnchor="middle" className="rg-type">{r.type}</text>
                      )}
                    </g>
                  );
                })}
              </g>
              <g className="rg-nodes">
                {graph.nodes.map((n, i) => {
                  const p = sim.nodes[i];
                  const on = !lit || lit.nodes.has(n.id);
                  const sel = picked?.id === n.id;
                  return (
                    <g
                      key={n.id}
                      ref={(el) => {
                        nodeEls.current[i] = el;
                      }}
                      className={`rg-node${on ? "" : " dim"}${sel ? " sel" : ""}`}
                      transform={`translate(${p.x} ${p.y})`}
                      tabIndex={i === active ? 0 : -1}
                      role="button"
                      aria-pressed={sel}
                      aria-label={`${n.labels.join(", ") || "Node"}: ${n.caption}. ${plural(n.degree, "relationship")} in the drawing.`}
                      onPointerDown={(e) => onNodeDown(e, i)}
                      onKeyDown={(e) => onNodeKey(e, i)}
                      onFocus={() => setActive(i)}
                    >
                      <circle r={p.r + 4} className="rg-ring" />
                      <circle r={p.r} style={{ fill: `var(--sw-paint-${paintOf(n.label)})` }} className="rg-dot" />
                      {(showCaptions || on && !!lit || sel) && (
                        <text y={p.r + 14} textAnchor="middle" className="rg-cap">{short(n.caption)}</text>
                      )}
                      <title>{`${n.labels.map((l) => `:${l}`).join("")} ${n.caption}`}</title>
                    </g>
                  );
                })}
              </g>
            </g>
          </svg>
        </div>
        <div className="rg-panel" aria-live="polite">
          {picked ? (
            <>
              <div className="rg-panel-head">
                <div className="rg-chips">
                  {picked.labels.map((l) => <span key={l} className="rg-chip" style={{ ["--paint" as string]: `var(--sw-paint-${paintOf(l)})` }}>{l}</span>)}
                </div>
                <button type="button" className="rg-x" onClick={() => setPick(null)} aria-label="Close">×</button>
              </div>
              <p className="rg-title">{picked.caption}</p>
              <Props p={picked.properties} id={picked.id} kind="node" />
              <RelList
                rels={graph.rels.filter((r) => r.source === picked.id || r.target === picked.id)}
                from={picked.id}
                name={(id) => nodeById(id).caption}
                onPick={(id) => setPick({ kind: "rel", id })}
              />
            </>
          ) : pickedRel ? (
            <>
              <div className="rg-panel-head">
                <span className="rg-chip rel">{pickedRel.type}</span>
                <button type="button" className="rg-x" onClick={() => setPick(null)} aria-label="Close">×</button>
              </div>
              <p className="rg-title">
                <button type="button" className="rg-link" onClick={() => setPick({ kind: "node", id: ends(pickedRel)[0].id })}>{ends(pickedRel)[0].caption}</button>
                {" → "}
                <button type="button" className="rg-link" onClick={() => setPick({ kind: "node", id: ends(pickedRel)[1].id })}>{ends(pickedRel)[1].caption}</button>
              </p>
              <Props p={pickedRel.properties} id={pickedRel.id} kind="relationship" />
            </>
          ) : (
            <p className="rg-help">
              Pick a node or a relationship to read its properties. With the keyboard: Tab to the drawing, arrow keys to move between nodes, Enter to read one, Shift with an arrow to move it.
            </p>
          )}
        </div>
      </div>
      <div className="rg-legend" role="group" aria-label="Legend">
        <ul>
          {[...labelCounts].map(([l, n]) => (
            <li key={l}><span className="rg-sw" style={{ background: `var(--sw-paint-${paintOf(l)})` }} aria-hidden="true" />{l} <span className="rg-n">{n.toLocaleString("en")}</span></li>
          ))}
        </ul>
        {typeCounts.size > 0 && (
          <ul>
            {[...typeCounts].map(([t, n]) => (
              <li key={t}><span className="rg-sw line" aria-hidden="true" />{t} <span className="rg-n">{n.toLocaleString("en")}</span></li>
            ))}
          </ul>
        )}
      </div>
    </figure>
  );
}

function Props({ p, id, kind }: { p: Record<string, unknown>; id: number; kind: "node" | "relationship" }) {
  const entries = Object.entries(p).sort(([a], [b]) => a.localeCompare(b));
  return (
    <>
      <dl className="rg-props">
        <div className="rg-prop">
          <dt>elementId</dt>
          <dd>{`${kind === "node" ? "4" : "5"}:rl-id:${kind === "node" ? "n" : "r"}${id}`}</dd>
        </div>
        {entries.map(([k, v]) => (
          <div key={k} className="rg-prop">
            <dt>{k}</dt>
            <dd>{showValue(v)}</dd>
          </div>
        ))}
      </dl>
      {!entries.length && <p className="rg-help">No properties.</p>}
    </>
  );
}

function RelList({ rels, from, name, onPick }: { rels: GRel[]; from: number; name: (id: number) => string; onPick: (id: number) => void }) {
  if (!rels.length) return null;
  const shown = rels.slice(0, 24);
  return (
    <div className="rg-rels-list">
      <p className="rg-sub">{plural(rels.length, "relationship")} in the drawing</p>
      <ul>
        {shown.map((r) => {
          const out = r.source === from;
          const other = out ? r.target : r.source;
          return (
            <li key={r.id}>
              <button type="button" className="rg-link" onClick={() => onPick(r.id)}>
                {out ? "" : "← "}<span className="rg-mono">:{r.type}</span>{out ? " → " : " "}{name(other)}
              </button>
            </li>
          );
        })}
      </ul>
      {rels.length > shown.length && <p className="rg-help">and {rels.length - shown.length} more</p>}
    </div>
  );
}

function count(xs: string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return new Map([...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
}

const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;
