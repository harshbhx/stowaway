// Ask before anything is asked: what the agent is, in one line, and three questions that each show a different side of
// it, with what each will draw and the tools it will call; then shorter questions to try, and where the agent's work
// is kept. The small drawings on the cards are the shapes the answers take (a ranked list, a checked list, a map, a
// before and after), not pictures of results.
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { A } from "../kit";
import { ArrowRight } from "../icons";
import { Pip } from "../pip/Pip";
import type { Example, ExampleKind } from "./suggest";

function Shape({ kind }: { kind: ExampleKind }) {
  if (kind === "list" || kind === "check")
    return (
      <svg viewBox="0 0 64 40" aria-hidden="true" className="ask-ex-shape">
        {[30, 24, 19, 15, 11].map((w, i) => (
          <g key={i} transform={`translate(0 ${3 + i * 7.5})`}>
            <rect x="0" y="0" width="5" height="4" rx="1" className="sh-rank" />
            <rect x="9" y="0" width="22" height="4" rx="2" className="sh-text" />
            {kind === "check" ? <circle cx={58} cy={2} r={2.4} className={i === 0 || i === 3 ? "sh-hit" : "sh-miss"} /> : <rect x={34} y="0.5" width={w} height="3" rx="1.5" className="sh-bar" />}
          </g>
        ))}
      </svg>
    );
  if (kind === "map")
    return (
      <svg viewBox="0 0 64 40" aria-hidden="true" className="ask-ex-shape">
        {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={4 + (i % 12) * 5} cy={5 + Math.floor(i / 12) * 7} r={0.9} className="sh-dot" />)}
        <path d="M9 30Q24 6 44 12" className="sh-arc" />
        <path d="M14 33Q30 22 44 12" className="sh-arc" />
        <circle cx="44" cy="12" r="3" className="sh-target" />
      </svg>
    );
  return (
    <svg viewBox="0 0 64 40" aria-hidden="true" className="ask-ex-shape">
      <line x1="6" x2="58" y1="6" y2="6" className="sh-text" />
      <path d="M8 32L56 10" className="sh-arc" />
      <circle cx="8" cy="32" r="3" className="sh-rank" />
      <circle cx="56" cy="10" r="3.6" className="sh-target" />
    </svg>
  );
}

export function EmptyState({ examples, more, records, onAsk, disabled, answerer }: { examples: Example[]; more: string[]; records: number | null; onAsk: (q: string) => void; disabled: boolean; answerer: string }) {
  return (
    <section className="ask-hello" aria-labelledby="ask-hello-h">
      <div className="ask-hello-head">
        <Pip mood="curious" size={64} follow className="pip-alive" />
        <Heading level={2} type="display-3" id="ask-hello-h">Ask the graph what could arrive next, and why</Heading>
        <p className="ask-hello-lede">
          {answerer} looks each answer up in {records ? `${records.toLocaleString("en")} first records` : "the first records"}, in a Relate graph running in this tab. You see every lookup and the Cypher it ran, and what it found is drawn: a ranked list, a map, a chart.
        </p>
      </div>
      <ol className="ask-ex">
        {examples.map((e) => (
          <li key={e.q}>
            <ClickableCard label={e.q} isDisabled={disabled} onClick={() => onAsk(e.q)} padding={4} height="100%">
              <span className="ask-ex-card">
                <Shape kind={e.kind} />
                <span className="ask-ex-q">{e.q}</span>
                <span className="ask-ex-shows">{e.shows}</span>
                <span className="ask-ex-tools">{e.tools.map((t) => <code key={t}>{t}</code>)}<Icon icon={ArrowRight} size="sm" color="inherit" /></span>
              </span>
            </ClickableCard>
          </li>
        ))}
      </ol>
      <div className="ask-more">
        <span className="ask-next-k">Or try</span>
        <ul>
          {more.map((q) => (
            <li key={q}><button type="button" className="ask-chip" disabled={disabled} onClick={() => onAsk(q)}><span>{q}</span></button></li>
          ))}
        </ul>
      </div>
      <Text type="supporting" color="secondary">
        Every lookup and answer is kept in this browser's graph: <A href="/trail">open the agent's trail</A>. The same 14 tools run as an MCP server for Claude Desktop, Claude Code or Cursor: <A href="/docs/agents">set it up</A>.
      </Text>
    </section>
  );
}
