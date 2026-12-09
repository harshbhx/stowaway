// What the agent did inside one turn, in the shape of shadcn's AI Elements (Chain of Thought, Tool), built from the
// site's tokens and Astryx's CodeBlock. A summary line ("Looked it up in 4 steps, 2.9 s") opens onto one card per
// lookup, streamed as it happens (ui/agent/Tool.tsx): the tool in plain words, a badge for its state and the time it
// took; each card opens onto the Relate queries it ran and what came back. Every card is a real lookup, never narration.
//
// Which cards are open: the visitor's choice always wins and stays as they left it. Otherwise a lookup that runs longer
// than a moment opens by itself (so a quick one never flickers open and shut) and stays open while the turn works, so
// its Cypher and rows can be read as the answerer reads them; when the answer arrives, those cards close quietly. The
// page keeps what the reader is looking at where it is while they do (`overflow-anchor`, styles/ask.css).
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import type { Step } from "../../agent/steps";
import { usePlaces } from "../../lib/data";
import { plural } from "../../lib/names";
import { Chat, Check } from "../icons";
import { glideTo } from "./scroll";
import { Chevron, Reveal, rowsOf, ToolCard } from "./Tool";
import { stateOf } from "./toolModel";
import { inputWords, namesIn } from "./visualModel";

/** One line of a turn's trace: a tool call, or what Claude said between calls. */
export type TraceItem = { type: "step"; step: Step } | { type: "note"; text: string };

/** How long a lookup runs before its card opens by itself. */
const GRACE = 250;

function NoteLine({ text }: { text: string }) {
  return (
    <li className="trace-line is-note">
      <span className="step-icon is-note" aria-hidden="true"><Icon icon={Chat} size="xsm" color="inherit" /></span>
      <div className="ask-note"><Text type="supporting" color="secondary">{text}</Text></div>
    </li>
  );
}

/** The Chain of Thought pattern: a summary of the turn's lookups that opens onto each of them. `reveal` opens one card
 *  and brings its header into view (a drawing's "Show the lookup" uses it); its `n` changes on every request. */
export function Trace({ items, running, ms: total, reader = "What the agent read back", reveal }: { items: TraceItem[]; running: boolean; ms: number | null; since?: number; reader?: string; reveal?: { id: string; n: number } | null }) {
  const [open, setOpen] = useState(true);
  // the cards the visitor opened or closed themselves
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  // the lookups that ran long enough to open by themselves; open while the turn works
  const [held, setHeld] = useState<ReadonlySet<string>>(() => new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const [focusTo, setFocusTo] = useState<string | null>(null);
  const places = usePlaces();
  const box = useRef<HTMLElement>(null);
  const listId = useId();
  const names = useMemo(() => namesIn(items), [items]);
  const placeName = useMemo(() => {
    const m = new Map((places ?? []).map((p) => [p.id, p.name]));
    return (id: number) => m.get(id);
  }, [places]);
  // a step started a moment ago gets a clock; one restored from the session does not
  const starts = useRef(new Map<string, number>());

  const steps = items.flatMap((i) => (i.type === "step" ? [i.step] : []));
  const runKey = running ? steps.filter((s) => s.status === "running").map((s) => s.id).join(" ") : "";

  useEffect(() => {
    const t = timers.current;
    const live = new Set(runKey ? runKey.split(" ") : []);
    for (const [id, h] of t) {
      if (live.has(id)) continue;
      clearTimeout(h);
      t.delete(id);
    }
    for (const id of live)
      if (!t.has(id))
        t.set(id, setTimeout(() => {
          t.delete(id);
          setHeld((h) => new Set(h).add(id));
        }, GRACE));
  }, [runKey]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    if (!reveal) return;
    setOpen(true);
    setChosen((c) => ({ ...c, [reveal.id]: true }));
    setFocusTo(reveal.id);
  }, [reveal]);
  // once the card is open: its header to the top of the view (it opens downwards, so the header stays put), and the
  // keyboard's focus on it, so the next Tab is inside what was asked for
  useLayoutEffect(() => {
    if (!focusTo) return;
    setFocusTo(null);
    const card = box.current?.querySelector<HTMLElement>(`#step-${CSS.escape(focusTo)}`);
    if (!card) return;
    card.querySelector<HTMLElement>(".tool-trigger")?.focus({ preventScroll: true });
    glideTo(card);
  }, [focusTo]);

  if (!items.length) return null;
  for (const s of steps) if (s.status === "running" && !starts.current.has(s.id)) starts.current.set(s.id, performance.now());
  const refused = steps.filter((s) => stateOf(s) === "error").length;
  const stopped = steps.filter((s) => stateOf(s) === "stopped").length;
  const rows = steps.reduce((a, s) => a + rowsOf(s), 0);
  const summary = running
    ? steps.length ? `Looking it up: ${plural(steps.length, "lookup")} so far` : "Looking it up"
    : `Looked it up in ${plural(steps.length, "step")}${refused ? `, ${refused} refused` : ""}${stopped ? `, ${stopped} stopped` : ""}${total !== null ? `, ${(total / 1000).toFixed(1)} s` : ""}`;
  const isOpen = (s: Step) => chosen[s.id] ?? (running && held.has(s.id));
  return (
    <section className="ask-log trace" aria-label="What it looked up in the records" ref={box} data-state={open ? "open" : "closed"}>
      <button type="button" className="cot-trigger" aria-expanded={open} aria-controls={listId} onClick={() => setOpen((o) => !o)}>
        {running ? (
          <span className="cot-icon is-running" aria-hidden="true"><i /></span>
        ) : (
          <span className="cot-icon" aria-hidden="true"><Icon icon={Check} size="xsm" color="inherit" /></span>
        )}
        <span className="trace-summary">{summary}</span>
        {!running && rows > 0 && <span className="trace-rows">{plural(rows, "row")} from Relate</span>}
        <Chevron />
      </button>
      <Reveal id={listId} open={open}>
        <ol className="trace-lines">
          {items.map((i, k) =>
            i.type === "step" ? (
              <ToolCard
                key={i.step.id}
                step={i.step}
                words={inputWords(i.step, names, placeName)}
                reader={reader}
                open={isOpen(i.step)}
                auto={chosen[i.step.id] !== true}
                onToggle={() => setChosen((c) => ({ ...c, [i.step.id]: !isOpen(i.step) }))}
                started={starts.current.get(i.step.id)}
              />
            ) : (
              <NoteLine key={`n${k}`} text={i.text} />
            ),
          )}
        </ol>
      </Reveal>
    </section>
  );
}
