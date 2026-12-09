// What the agent did inside one turn, in the shape of shadcn's AI Elements (Chain of Thought, Tool), built from Astryx
// parts. A summary line ("Looked it up in 4 steps, 2.9 s") opens onto one card per lookup, streamed as it happens: the
// tool in plain words, what it was asked, and how many rows came back in how long. Each card opens onto the code it
// ran: every Relate query, highlighted, with its parameters, a copy button and a link that runs it again in the
// engine room, then the exact result the model or the planner read. Every card is a real lookup, never narration.
import { useEffect, useMemo, useRef, useState } from "react";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { Link as RouterLink } from "react-router-dom";
import type { Step } from "../../agent/steps";
import { usePlaces } from "../../lib/data";
import { plural } from "../../lib/names";
import { cypher } from "../cypher";
import { ArrowRight, Bolt, Chat, Check, Close } from "../icons";
import { engineHref } from "./engineLink";
import { inputWords, namesIn } from "./visualModel";

/** One line of a turn's trace: a tool call, or what Claude said between calls. */
export type TraceItem = { type: "step"; step: Step } | { type: "note"; text: string };

const rowsOf = (s: Step) => s.queries.reduce((a, q) => a + q.rows, 0);
const msOf = (s: Step) => s.ms ?? s.queries.reduce((a, q) => a + q.ms, 0);
const where = (name: string) => (name === "console" || name === "cypher" ? "Cypher written for this question" : `queries/${name}.cypher`);
const ms = (n: number) => (n < 1000 ? `${Math.max(1, Math.round(n))} ms` : `${(n / 1000).toFixed(1)} s`);

function outcome(s: Step): string {
  if (s.status === "running") return "";
  if (s.status === "error") return "refused";
  if (!s.queries.length) return s.kind === "action" ? "done in this tab" : "read in this tab";
  return `${plural(rowsOf(s), "row")} · ${ms(msOf(s))}`;
}

function StepIcon({ s }: { s: Step }) {
  if (s.status === "running") return <span className="step-icon is-running"><Spinner size="sm" aria-label="Running" /></span>;
  return (
    <span className={`step-icon ${s.status === "error" ? "is-error" : s.kind === "action" ? "is-action" : "is-done"}`} aria-hidden="true">
      <Icon icon={s.status === "error" ? Close : s.kind === "action" ? Bolt : Check} size="xsm" color="inherit" />
    </span>
  );
}

/** The model's or the planner's view of a result: the compact JSON it read, cut to a readable length. */
function resultText(output: unknown): string {
  const text = JSON.stringify(output, null, 2) ?? "";
  const lines = text.split("\n");
  return lines.length > 60 ? `${lines.slice(0, 60).join("\n")}\n…  (${lines.length - 60} more lines)` : text;
}

/** Ticks while a step runs, so a slow lookup shows it is alive. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(t);
  }, []);
  return <span className="trace-clock" aria-hidden="true">{((now - since) / 1000).toFixed(1)} s</span>;
}

/** The Tool pattern: one call as a card, from what it was asked to what came back. */
export function StepCard({ step, words, reader, open, onOpen, started }: { step: Step; words: string[]; reader: string; open: boolean; onOpen: (open: boolean) => void; started?: number }) {
  const out = outcome(step);
  const label = `${step.title}${words.length ? `: ${words.join(", ")}` : ""}${out ? `, ${out}` : step.status === "running" ? ", running" : ""}`;
  const head = (
    <span className="step-head">
      <StepIcon s={step} />
      <span className="step-what">
        <span className="step-title">{step.title}</span>
        <code className="step-tool">{step.tool}</code>
        {words.length > 0 && <span className="step-args">{words.join(" · ")}</span>}
      </span>
      <span className={`step-meta${step.status === "error" ? " is-error" : ""}`}>
        {step.status === "running" ? (started !== undefined ? <Elapsed since={started} /> : "running") : out}
      </span>
    </span>
  );
  if (step.status === "running") return <li className="trace-line step is-running" aria-label={label}><div className="step-row">{head}</div></li>;
  return (
    <li className={`trace-line step is-${step.status}`} id={`step-${step.id}`} aria-label={label}>
      <Collapsible trigger={head} chevronPosition="end" isOpen={open} onOpenChange={onOpen}>
        <div className="step-body">
          {step.status === "error" && <p className="step-refused"><b>Refused.</b> {step.error}</p>}
          {Object.keys(step.input).length > 0 && (
            <div className="step-asked">
              <span className="step-k">Asked with</span>
              <code>{JSON.stringify(step.input)}</code>
            </div>
          )}
          {step.queries.map((q, i) => {
            const href = engineHref(q);
            return (
              <div className="step-q" key={i}>
                <CodeBlock code={q.query.trim()} language={cypher} title={where(q.name)} size="sm" width="100%" maxHeight={300} hasLanguageLabel={false} />
                <div className="step-q-foot">
                  <span className="step-q-stat">{plural(q.rows, "row")} in {ms(q.ms)}, in Relate in this tab</span>
                  {href && (
                    <RouterLink className="step-run" to={href}>
                      Run it in the engine room<Icon icon={ArrowRight} size="xsm" color="inherit" />
                    </RouterLink>
                  )}
                </div>
              </div>
            );
          })}
          {step.status === "done" && step.output !== undefined && (
            <CodeBlock code={resultText(step.output)} language="json" title={reader} size="sm" width="100%" maxHeight={260} hasLanguageLabel={false} />
          )}
        </div>
      </Collapsible>
    </li>
  );
}

function NoteLine({ text }: { text: string }) {
  return (
    <li className="trace-line is-note">
      <span className="step-icon is-note" aria-hidden="true"><Icon icon={Chat} size="xsm" color="inherit" /></span>
      <div className="ask-note"><Text type="supporting" color="secondary">{text}</Text></div>
    </li>
  );
}

/** The Chain of Thought pattern: a summary of the turn's lookups that opens onto each of them. `reveal` opens one card
 *  and brings it into view (a visual's "drawn from" link uses it); its `n` changes on every request. */
export function Trace({ items, running, ms: total, reader = "What the agent read back", reveal }: { items: TraceItem[]; running: boolean; ms: number | null; since?: number; reader?: string; reveal?: { id: string; n: number } | null }) {
  const [open, setOpen] = useState(true);
  const [cards, setCards] = useState<Record<string, boolean>>({});
  const places = usePlaces();
  const box = useRef<HTMLElement>(null);
  const names = useMemo(() => namesIn(items), [items]);
  const placeName = useMemo(() => {
    const m = new Map((places ?? []).map((p) => [p.id, p.name]));
    return (id: number) => m.get(id);
  }, [places]);
  // a step started a moment ago gets a clock; one restored from the session does not
  const starts = useRef(new Map<string, number>());

  useEffect(() => {
    if (!reveal) return;
    setOpen(true);
    setCards((c) => ({ ...c, [reveal.id]: true }));
    const t = setTimeout(() => box.current?.querySelector(`#step-${CSS.escape(reveal.id)}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }), 60);
    return () => clearTimeout(t);
  }, [reveal]);

  const steps = items.flatMap((i) => (i.type === "step" ? [i.step] : []));
  if (!items.length) return null;
  for (const s of steps) if (s.status === "running" && !starts.current.has(s.id)) starts.current.set(s.id, performance.now());
  const now = steps.find((s) => s.status === "running");
  const refused = steps.filter((s) => s.status === "error").length;
  const rows = steps.reduce((a, s) => a + rowsOf(s), 0);
  const summary = running
    ? now ? `${now.title}…` : `${plural(steps.length, "lookup")} so far`
    : `Looked it up in ${plural(steps.length, "step")}${refused ? `, ${refused} refused` : ""}${total !== null ? `, ${(total / 1000).toFixed(1)} s` : ""}`;
  return (
    <section className="ask-log trace" aria-label="What it looked up in the records" ref={box}>
      <Collapsible
        isOpen={open}
        onOpenChange={setOpen}
        chevronPosition="end"
        trigger={
          <HStack gap={2} vAlign="center">
            {running ? <span className="step-icon is-running"><Spinner size="sm" aria-label="Working" /></span> : <span className="step-icon is-summary" aria-hidden="true"><Icon icon={Check} size="xsm" color="inherit" /></span>}
            <span className={running ? "trace-summary shimmer" : "trace-summary"}><Text type="supporting" weight="semibold" color={running ? "primary" : "secondary"}>{summary}</Text></span>
            {!running && rows > 0 && <span className="trace-rows">{plural(rows, "row")} from Relate</span>}
          </HStack>
        }
      >
        <ol className="trace-lines">
          {items.map((i, k) =>
            i.type === "step" ? (
              <StepCard key={i.step.id} step={i.step} words={inputWords(i.step, names, placeName)} reader={reader} open={!!cards[i.step.id]} onOpen={(o) => setCards((c) => ({ ...c, [i.step.id]: o }))} started={starts.current.get(i.step.id)} />
            ) : (
              <NoteLine key={`n${k}`} text={i.text} />
            ),
          )}
        </ol>
      </Collapsible>
    </section>
  );
}
