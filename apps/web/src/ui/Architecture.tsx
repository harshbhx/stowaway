// How STOWAWAY fits together, as one diagram: the data and the pipeline on the left (Python, Relate's Python
// binding), the one graph file in the middle, and everything that reads it on the right: the site (Relate
// WebAssembly in a worker), the agent, and the MCP server. The same Cypher files drive all of them.
import { Code } from "@astryxdesign/core/Code";
import { Text } from "@astryxdesign/core/Text";

const BOX = { w: 196, h: 64 };

function Box({ x, y, title, sub, tone = "plain" }: { x: number; y: number; title: string; sub: string; tone?: "plain" | "core" | "out" }) {
  return (
    <g className={`ar-box ${tone}`} transform={`translate(${x} ${y})`}>
      <rect width={BOX.w} height={BOX.h} rx={10} />
      <text x={14} y={26} className="ar-t">{title}</text>
      <text x={14} y={46} className="ar-s">{sub}</text>
    </g>
  );
}

function Arrow({ d, label, lx, ly }: { d: string; label?: string; lx?: number; ly?: number }) {
  return (
    <g className="ar-edge">
      <path d={d} markerEnd="url(#ar-head)" />
      {label && <text x={lx} y={ly} className="ar-l">{label}</text>}
    </g>
  );
}

export function Architecture() {
  return (
    <figure className="arch">
      <svg viewBox="0 0 1100 460" role="img" aria-label="Architecture. FirstRecords and GBIF data go through the Python pipeline into one Relate store, data/stowaway.rl, with sealed capsules for 1980 to 2010. The store is exported for the browser, where Relate WebAssembly rebuilds it in a worker. The site, the agent and the MCP server all run the same Cypher files in queries/ against it.">
        <defs>
          <marker id="ar-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" /></marker>
        </defs>
        <text x={20} y={28} className="ar-col">Build, once (Python)</text>
        <text x={452} y={28} className="ar-col">One graph</text>
        <text x={884} y={28} className="ar-col">Use, anywhere</text>

        <Box x={20} y={52} title="FirstRecords v4.0" sub="79,621 first records, Zenodo" />
        <Box x={20} y={146} title="GBIF occurrences" sub="present-day evidence, names" />
        <Box x={20} y={262} title="stowaway pipeline" sub="clean, learn, back-test" tone="core" />
        <Box x={20} y={372} title="stowaway verify" sub="16 checks in about a minute" />

        <Box x={452} y={170} title="data/stowaway.rl" sub="Relate store, 26,596 nodes" tone="core" />
        <Box x={452} y={262} title="capsules/1980 to 2010" sub="sealed: nothing after the year" />
        <Box x={452} y={52} title="queries/*.cypher" sub="every query, used everywhere" tone="core" />
        <Box x={452} y={372} title="results/" sub="scorecard, sealed forecast" />

        <Box x={884} y={52} title="This site" sub="Relate WASM in a worker" tone="out" />
        <Box x={884} y={146} title="Ask STOWAWAY" sub="13 tools; planner or Claude" tone="out" />
        <Box x={884} y={262} title="MCP server" sub="Claude Code, Desktop, Cursor" tone="out" />
        <Box x={884} y={372} title="Relate CLI and MCP" sub="read-only, on a capsule" tone="out" />

        <Arrow d="M20 90 C 6 90, 6 286, 16 286" />
        <Arrow d="M118 210 L118 256" />
        <Arrow d="M216 294 C 330 294, 340 202, 446 202" label="relate-db" lx={300} ly={236} />
        <Arrow d="M216 300 C 330 300, 340 294, 446 294" />
        <Arrow d="M216 312 C 330 312, 340 392, 446 392" label="back-test" lx={318} ly={352} />
        <Arrow d="M452 416 L222 416" label="re-runs the test" lx={268} ly={436} />
        <Arrow d="M550 116 L550 164" />
        <Arrow d="M648 202 C 760 202, 760 84, 878 84" label="export, OPFS" lx={720} ly={128} />
        <Arrow d="M648 202 C 760 202, 760 178, 878 178" />
        <Arrow d="M648 210 C 760 210, 760 294, 878 294" label="Node, stdio" lx={734} ly={268} />
        <Arrow d="M648 294 C 760 294, 760 404, 878 404" />
        <Arrow d="M982 116 L982 140" />
      </svg>
      <figcaption><Text type="supporting">Every arrow is code in the repository. The site, the agent, the MCP server, the pipeline and the tests read the same Cypher files, and a test checks that the browser graph answers exactly like <Code>data/stowaway.rl</Code>.</Text></figcaption>
    </figure>
  );
}
