// How it works, as one drawing of a route in the graph: the species at the top of the visitor's own list, the places
// it is already recorded in, and the routes from those places into the visitor's place. Three steps sit over the
// drawing's three columns, one Pip each. It is the pattern the list's query matches in Relate,
//   (:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE]->(:Region {id: $place})
// drawn from the live answer's rows; until the graph has answered, the drawing keeps its place in outline.
import type { CSSProperties } from "react";
import { Code } from "@astryxdesign/core/Code";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import type { WatchRow } from "../../engine/types";
import { the } from "../../lib/names";
import { A, SiteHead } from "../kit";
import { GROUP_PAINT } from "../paints";
import { Pip } from "../pip/Pip";
import type { PipMood } from "../pip/pipSvg";
import type { Quick } from "../QuickBoard";

type Node = { x: number; y: number };
interface Layout {
  w: number;
  h: number;
  species: Node;
  target: Node;
  places: Node[];
  /** where a place's name goes, relative to its square */
  label: (i: number) => { dx: number; dy: number; anchor: "start" | "middle" | "end" };
  curve: (a: Node, b: Node) => string;
}

const across = (a: Node, b: Node) => {
  const d = (b.x - a.x) * 0.5;
  return `M${a.x} ${a.y}C${a.x + d} ${a.y} ${b.x - d} ${b.y} ${b.x} ${b.y}`;
};
const down = (a: Node, b: Node) => {
  const d = (b.y - a.y) * 0.5;
  return `M${a.x} ${a.y}C${a.x} ${a.y + d} ${b.x} ${b.y - d} ${b.x} ${b.y}`;
};

/** Wide: left to right, under the three steps. Narrow (a phone): top to bottom, two places, names outside. */
function layout(n: number, narrow: boolean): Layout {
  if (narrow) {
    const xs = n === 1 ? [210] : [140, 280];
    return {
      w: 420, h: 360,
      species: { x: 210, y: 56 }, target: { x: 210, y: 300 },
      places: xs.slice(0, n).map((x) => ({ x, y: 178 })),
      label: (i) => (n === 1 ? { dx: 18, dy: -2, anchor: "start" } : i === 0 ? { dx: -16, dy: -2, anchor: "end" } : { dx: 16, dy: -2, anchor: "start" }),
      curve: down,
    };
  }
  const ys = n === 1 ? [130] : n === 2 ? [95, 165] : [60, 130, 200];
  return {
    w: 1000, h: 260,
    species: { x: 167, y: 130 }, target: { x: 833, y: 130 },
    places: ys.slice(0, n).map((y) => ({ x: 500, y })),
    label: () => ({ dx: 0, dy: -16, anchor: "middle" }),
    curve: across,
  };
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

function RouteDrawing({ row, target }: { row: WatchRow | null; target: string | null }) {
  const narrow = useMediaQuery("(max-width: 719px)");
  const via = row ? [...row.via].sort((a, b) => b.q - a.q).slice(0, narrow ? 2 : 3) : [];
  const L = layout(row ? Math.max(1, via.length) : narrow ? 2 : 3, narrow);
  const qMax = Math.max(...via.map((v) => v.q), 1e-9);
  const paint = row ? `var(--sw-paint-${GROUP_PAINT[row.group] ?? "grey"})` : "var(--line-2)";
  const name = row ? row.common ?? row.name : "";
  const label = row && target
    ? `${name} is already recorded in ${via.map((v) => `${the(v.place)} (since ${v.since})`).join(", ")}, places with routes into ${the(target)}.`
    : "The drawing of a route, waiting for the graph.";
  const edge = (i: number) => ({ "--d": `${i * 90}ms` }) as CSSProperties;

  return (
    <svg className={`routes-draw${row ? "" : " is-wait"}`} viewBox={`0 0 ${L.w} ${L.h}`} role="img" aria-label={label}>
      {L.places.map((p, i) => <path key={`r${i}`} className="rd-rec" d={L.curve({ x: L.species.x + (narrow ? 0 : 12), y: L.species.y + (narrow ? 12 : 0) }, { x: p.x - (narrow ? 0 : 10), y: p.y - (narrow ? 9 : 0) })} pathLength={1} style={{ ...edge(i), stroke: paint }} />)}
      {L.places.map((p, i) => (
        <path key={`t${i}`} className="rd-route" d={L.curve({ x: p.x + (narrow ? 0 : 10), y: p.y + (narrow ? 9 : 0) }, { x: L.target.x - (narrow ? 0 : 16), y: L.target.y - (narrow ? 16 : 0) })} pathLength={1}
          style={{ ...edge(i + 3), strokeWidth: via[i] ? 1.5 + 6 * (via[i].q / qMax) : 2 }} />
      ))}
      <g className="rd-species">
        <circle cx={L.species.x} cy={L.species.y} r={11} style={{ fill: paint }} />
        {row && <text x={L.species.x} y={L.species.y - (narrow ? 22 : 24)} textAnchor="middle" className={row.common ? "rd-name" : "rd-name sci"}>{clip(name, narrow ? 34 : 30)}</text>}
        {row && !narrow && <text x={L.species.x} y={L.species.y + 34} textAnchor="middle" className="rd-sub">number 1 on the list</text>}
      </g>
      {L.places.map((p, i) => {
        const v = via[i];
        const at = L.label(i);
        return (
          <g key={`p${i}`} className="rd-place">
            <rect x={p.x - 9} y={p.y - 7} width={18} height={14} rx={3} />
            {v && (
              <text x={p.x + at.dx} y={p.y + at.dy} textAnchor={at.anchor} className="rd-pname">
                {narrow ? (
                  <>
                    <tspan x={p.x + at.dx}>{clip(v.place, 13)}</tspan>
                    <tspan x={p.x + at.dx} dy={19} className="rd-sub">since {v.since}</tspan>
                  </>
                ) : (
                  <>{clip(v.place, 26)}<tspan className="rd-sub" dx={6}>since {v.since}</tspan></>
                )}
              </text>
            )}
          </g>
        );
      })}
      <g className="rd-target">
        <circle cx={L.target.x} cy={L.target.y} r={15} />
        {target && <text x={L.target.x} y={L.target.y + 40} textAnchor="middle" className="rd-name">{clip(target, 30)}</text>}
      </g>
    </svg>
  );
}

const STEPS: { mood: PipMood; crate?: boolean; title: string; body: string }[] = [
  { mood: "idle", crate: true, title: "A species turns up somewhere new", body: "Seeds ride in soil, insects in wood and fruit. When one is found in a new place, the year is written down: a first record." },
  { mood: "searching", title: "Shared arrivals make a route", body: "When species found in one place keep turning up in another a few years later, the graph learns a route. The thicker the line, the stronger the route." },
  { mood: "thinking", title: "Your list follows the routes in", body: "A species ranks high when it already lives in places with strong routes into yours, and isn't recorded in yours yet." },
];

export function HowItWorks({ q }: { q: Quick }) {
  const row = q.live ? q.shown?.find((r) => r.via.length > 0) ?? null : null;
  const target = q.target?.name ?? null;
  return (
    <section className="lhow" id="how" aria-labelledby="how-h">
      <SiteHead id="how-h" title="How a species reaches your list">
        {row && target ? <>Here is the route behind number 1 on {the(target)}'s list, drawn from the graph in this tab.</> : <>Three ideas, drawn from the graph in this tab once it is open.</>}
      </SiteHead>
      <ol className="how-steps">
        {STEPS.map((s) => (
          <li key={s.title}>
            <span className="how-pip" aria-hidden="true"><Pip mood={s.mood} crate={s.crate} size={72} /></span>
            <Heading level={3}>{s.title}</Heading>
            <Text color="secondary">{s.body}</Text>
          </li>
        ))}
      </ol>
      <figure className="how-figure">
        <RouteDrawing row={row} target={target} />
        <figcaption className="how-pattern">
          <Text type="supporting">The same pattern, as the list's query asks Relate for it: <Code>(:Taxon)-[:RECORDED_IN]-&gt;(:Region)-[:ROUTE]-&gt;(:Region)</Code>. Every line above is a row it returned. <A href="/engine">See the queries</A></Text>
        </figcaption>
      </figure>
    </section>
  );
}
