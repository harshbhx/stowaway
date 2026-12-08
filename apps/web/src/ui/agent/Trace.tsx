// What the agent did inside one turn, in the shape of shadcn's AI Elements (Trace, Chain of Thought, Tool),
// built from Astryx parts so it is one design system with the rest of the site. A summary line ("Looked it up
// in 4 steps") opens onto the steps; each step is one line (icon, what ran, what for, what came back) that opens
// onto what it was asked and the Cypher it ran. Every line is a real lookup on the graph, never narration.
import { useEffect, useState } from "react";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { Step } from "../../agent/steps";
import { plural } from "../../lib/names";
import { Bolt, Chat, Check, Close } from "../icons";
import { QueryStrip } from "../query";

/** One line of a turn's trace: a tool call, or what Claude said between calls. */
export type TraceItem = { type: "step"; step: Step } | { type: "note"; text: string };

const rowsOf = (s: Step) => s.queries.reduce((a, q) => a + q.rows, 0);
const msOf = (s: Step) => s.queries.reduce((a, q) => a + q.ms, 0);

function verb(s: Step): string {
  if (s.status === "running") return "Running";
  if (s.status === "error") return "Refused";
  return s.kind === "action" ? "Did" : "Ran";
}

function outcome(s: Step): string {
  if (s.status === "running") return "";
  if (s.status === "error") return s.error ?? "refused";
  if (!s.queries.length) return s.kind === "action" ? "done in this tab" : "read in this tab";
  return `${plural(s.queries.length, "query", "queries")}, ${plural(rowsOf(s), "row")} in ${msOf(s).toFixed(0)} ms`;
}

function args(s: Step): string {
  return Object.entries(s.input)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.length}]` : typeof v === "object" ? "{…}" : String(v).slice(0, 60)}`)
    .join(", ");
}

function StepIcon({ s }: { s: Step }) {
  if (s.status === "running") return <Spinner size="sm" aria-label="Running" />;
  return (
    <span className={`trace-icon ${s.status === "error" ? "is-error" : s.kind === "action" ? "is-action" : "is-done"}`}>
      <Icon icon={s.status === "error" ? Close : s.kind === "action" ? Bolt : Check} size="xsm" />
    </span>
  );
}

/** The Tool pattern: one call, from what it was asked to what came back. */
export function ToolLine({ step }: { step: Step }) {
  const a = args(step);
  const detail = (a || step.queries.length > 0) && step.status !== "running";
  const head = (
    <HStack gap={2} vAlign="center" wrap="wrap">
      <StepIcon s={step} />
      <Text type="supporting" weight="semibold">{verb(step)} <code className="trace-tool">{step.tool}</code></Text>
      <Text type="supporting" color="secondary">{step.title}</Text>
      {outcome(step) && <span className={step.status === "error" ? "trace-err" : undefined}><Text type="supporting" color={step.status === "error" ? "inherit" : "secondary"} hasTabularNumbers>· {outcome(step)}</Text></span>}
    </HStack>
  );
  return (
    <li className={`trace-line is-${step.status}`} aria-label={`${verb(step)} ${step.tool}: ${step.title}${outcome(step) ? `, ${outcome(step)}` : ""}`}>
      {detail ? (
        <Collapsible trigger={head} chevronPosition="end" defaultIsOpen={false}>
          <VStack gap={2} paddingBlockStart={2}>
            {a && <Text type="supporting" color="secondary">Asked with {a}</Text>}
            {step.queries.map((q, i) => <QueryStrip key={i} result={q} />)}
          </VStack>
        </Collapsible>
      ) : head}
    </li>
  );
}

function NoteLine({ text }: { text: string }) {
  return (
    <li className="trace-line is-note">
      <HStack gap={2} vAlign="start">
        <span className="trace-icon is-note"><Icon icon={Chat} size="xsm" /></span>
        <div className="ask-note"><Text type="supporting" color="secondary">{text}</Text></div>
      </HStack>
    </li>
  );
}

/** Seconds since `since` (a performance.now() time), ticking while it is shown. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(t);
  }, []);
  return <span className="trace-clock" aria-hidden="true"><Text type="supporting" color="secondary" hasTabularNumbers>{((now - since) / 1000).toFixed(1)} s</Text></span>;
}

/** The Chain of Thought pattern: a summary of the turn's lookups that opens onto each of them. */
export function Trace({ items, running, ms, since }: { items: TraceItem[]; running: boolean; ms: number | null; since?: number }) {
  const [open, setOpen] = useState(true);
  const steps = items.flatMap((i) => (i.type === "step" ? [i.step] : []));
  if (!items.length) return null;
  const now = steps.find((s) => s.status === "running");
  const refused = steps.filter((s) => s.status === "error").length;
  const summary = running
    ? now ? `${now.title}…` : "Thinking about what to look up…"
    : `Looked it up in ${plural(steps.length, "step")}${refused ? `, ${refused} refused` : ""}${ms !== null ? `, ${(ms / 1000).toFixed(1)} s` : ""}`;
  return (
    <section className="ask-log trace" aria-label="What it looked up in the records">
      <Collapsible
        isOpen={open}
        onOpenChange={setOpen}
        chevronPosition="end"
        trigger={
          <HStack gap={2} vAlign="center">
            {running ? <Spinner size="sm" aria-label="Working" /> : <span className="trace-icon is-summary"><Icon icon={Check} size="xsm" /></span>}
            <span className={running ? "trace-summary shimmer" : "trace-summary"}><Text type="supporting" weight="semibold" color={running ? "primary" : "secondary"}>{summary}</Text></span>
            {running && since !== undefined && <Elapsed since={since} />}
          </HStack>
        }
      >
        <ol className="trace-lines">
          {items.map((i, k) => (i.type === "step" ? <ToolLine key={i.step.id} step={i.step} /> : <NoteLine key={`n${k}`} text={i.text} />))}
        </ol>
      </Collapsible>
    </section>
  );
}
