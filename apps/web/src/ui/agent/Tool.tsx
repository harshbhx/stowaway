// One tool call as a card, in the shape of shadcn's AI Elements (Tool, CodeBlock), built from the site's tokens and
// Astryx's CodeBlock. The header says the tool in plain words, its name in mono, what it was asked, a small badge for
// its state (Queued, Running, Done, Error, Stopped) and the time it took; it opens with a short height animation onto
// the Query (the parameters, then every Relate query it ran, highlighted, with copy and "Run it in the engine room")
// and the Result (how many rows, a compact table of the first few, and the exact JSON the answerer read).
// `Reveal` is the open-and-close used here and by the trace's summary: CSS grid rows from 0fr to 1fr, so it needs no
// measuring, keeps the header where it is, and is instant with reduced motion (styles/ask.css).
// A card that opened by itself (ui/agent/Trace.tsx) says what is happening, briefly, until its lookup has been done for
// a moment: if the answer comes at once it closes from there, without first opening out; if the answerer is still
// reading, the query and rows open out, and that change of height glides too.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type SVGProps } from "react";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Link as RouterLink } from "react-router-dom";
import type { Step } from "../../agent/steps";
import { plural } from "../../lib/names";
import { cypher } from "../cypher";
import { engineHref } from "./engineLink";
import { cell, displayQuery, heading, paramPairs, resultTable, STATE_LABEL, stateOf, type ToolState } from "./toolModel";

const where = (name: string) => (name === "console" || name === "cypher" ? "Cypher written for this question" : `queries/${name}.cypher`);
export const ms = (n: number) => (n < 1000 ? `${Math.max(1, Math.round(n))} ms` : `${(n / 1000).toFixed(1)} s`);
export const rowsOf = (s: Step) => s.queries.reduce((a, q) => a + q.rows, 0);
const msOf = (s: Step) => s.ms ?? s.queries.reduce((a, q) => a + q.ms, 0);
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** How long a card that opened by itself keeps its brief body after its lookup is done. */
const SETTLE = 450;

function Glyph({ d, ...p }: { d: string } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
      <path d={d} />
    </svg>
  );
}
const CHEVRON = "m6 9 6 6 6-6";
const COPY = "M9 9h10v10H9zM5 15V5h10";

/** The region under a disclosure trigger, opened and closed with a height animation. Its content is drawn the first
 *  time it opens and kept, so a close can play and a second open is instant. Closed, it is hidden from the page's
 *  reading and tab order once the close has played (`visibility`, in styles/ask.css). */
export function Reveal({ open, id, children, className, innerRef }: { open: boolean; id: string; children: ReactNode; className?: string; innerRef?: Ref<HTMLDivElement> }) {
  const [drawn, setDrawn] = useState(open);
  if (open && !drawn) setDrawn(true);
  return (
    <div id={id} className={`reveal${className ? ` ${className}` : ""}`} data-state={open ? "open" : "closed"}>
      <div className="reveal-inner" ref={innerRef}>{drawn ? children : null}</div>
    </div>
  );
}

/** The chevron every disclosure on Ask turns. */
export const Chevron = () => <Glyph d={CHEVRON} className="chev" />;

/** Ticks while a step runs, so a slow lookup shows it is alive. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    const t = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(t);
  }, []);
  return <span className="tool-time" aria-hidden="true">{((now - since) / 1000).toFixed(1)} s</span>;
}

/** A call's state as a small badge: a calm dot while it runs, a check when it's done, a cross when it was refused. */
export function ToolBadge({ state }: { state: ToolState }) {
  return (
    <span className={`tool-badge is-${state}`}>
      {state === "done" ? <Glyph d="M5 12l5 5 9-10" className="tool-badge-g" /> : state === "error" ? <Glyph d="M6 6l12 12M18 6 6 18" className="tool-badge-g" /> : <i aria-hidden="true" />}
      {STATE_LABEL[state]}
    </span>
  );
}

function CopyCode({ text, what }: { text: string; what: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      // the browser refused: nothing to undo
    }
  };
  return (
    <button type="button" className="tool-icon-btn" aria-label={done ? `Copied ${what}` : `Copy ${what}`} title={done ? "Copied" : "Copy"} onClick={() => void copy()}>
      {done ? <Glyph d="M5 12l5 5 9-10" /> : <Glyph d={COPY} />}
      <span className="visually-hidden" aria-live="polite">{done ? "Copied" : ""}</span>
    </button>
  );
}

/** A part of a card's body, under a quiet label (not a heading: a page of cards would read as a wall of them). */
function Section({ title, meta, children }: { title: string; meta?: ReactNode; children: ReactNode }) {
  return (
    <div className="tool-sec">
      <p className="tool-k">{title}{meta && <span className="tool-k-meta">{meta}</span>}</p>
      {children}
    </div>
  );
}

/** The exact JSON the model or the planner read, cut to a readable length, behind one quiet line. */
function ReadBack({ output, reader, open: first }: { output: unknown; reader: string; open: boolean }) {
  const [open, setOpen] = useState(first);
  const id = useId();
  const text = JSON.stringify(output, null, 2) ?? "";
  const lines = text.split("\n");
  const shown = lines.length > 60 ? `${lines.slice(0, 60).join("\n")}\n…  (${lines.length - 60} more lines)` : text;
  return (
    <div className="tool-read" data-state={open ? "open" : "closed"}>
      <button type="button" className="tool-read-trigger" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <Chevron />
        {reader}, as JSON
      </button>
      <Reveal id={id} open={open}>
        <CodeBlock code={shown} language="json" size="sm" width="100%" maxHeight={260} hasLanguageLabel={false} hasCopyButton={false} />
      </Reveal>
    </div>
  );
}

function Result({ step, reader }: { step: Step; reader: string }) {
  const t = resultTable(step.output);
  const rows = rowsOf(step);
  return (
    <Section title="Result" meta={<>{plural(rows, "row")} from Relate{step.ms !== undefined ? ` · ${ms(step.ms)}` : ""}</>}>
      {t && (
        <div className="tool-table-wrap" tabIndex={0} role="group" aria-label={`The first ${plural(t.rows.length, "row")} of ${t.total} ${t.noun}`}>
          <table className="tool-table">
            <thead><tr>{t.cols.map((c) => <th key={c} scope="col">{heading(c)}</th>)}</tr></thead>
            <tbody>{t.rows.map((r, i) => <tr key={i}>{t.cols.map((c) => <td key={c} className={typeof r[c] === "number" ? "is-num" : undefined}>{cell(r[c])}</td>)}</tr>)}</tbody>
          </table>
          {t.total > t.rows.length && <p className="tool-table-more">and {t.total - t.rows.length} more {t.noun}</p>}
        </div>
      )}
      <ReadBack output={step.output} reader={reader} open={!t} />
    </Section>
  );
}

function Query({ step, brief }: { step: Step; brief: boolean }) {
  const params = paramPairs(step.input);
  return (
    <Section title="Query" meta={step.queries.length > 1 ? `${step.queries.length} Relate queries` : undefined}>
      {params.length > 0 && (
        <dl className="tool-params" aria-label="Asked with">
          {params.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {step.status === "running" ? (
        <p className="tool-wait"><i aria-hidden="true" />Running in Relate, in this tab…</p>
      ) : brief ? (
        <p className="tool-wait is-still">Done: {plural(rowsOf(step), "row")} from Relate in {ms(msOf(step))}.</p>
      ) : !step.queries.length ? (
        step.status === "done" && <p className="tool-wait is-still">{step.kind === "action" ? "Done in this tab, with no query to the graph." : "Read in this tab, with no query to the graph."}</p>
      ) : (
        step.queries.map((q, i) => {
          const href = engineHref(q);
          const text = displayQuery(q.query);
          return (
            <div className="tool-q" key={i}>
              <div className="tool-q-head">
                <span className="tool-q-file">{where(q.name)}</span>
                <span className="tool-q-stat">{plural(q.rows, "row")} · {ms(q.ms)}</span>
                <span className="tool-q-acts">
                  <CopyCode text={text} what={`the query ${where(q.name)}`} />
                  {href && <RouterLink className="tool-run" to={href}>Run it in the engine room<Glyph d="M5 12h14m-6-6 6 6-6 6" /></RouterLink>}
                </span>
              </div>
              <CodeBlock code={text} language={cypher} size="sm" width="100%" maxHeight={240} hasLanguageLabel={false} hasCopyButton={false} />
            </div>
          );
        })
      )}
    </Section>
  );
}

/** The Tool pattern: one call as a card, from what it was asked to what came back. `auto`: the visitor hasn't opened
 *  it themselves, so while it is open it is open because its lookup ran long (and it keeps its brief body through the
 *  close that follows, rather than opening out as it closes). */
export function ToolCard({ step, words, reader, open, auto = false, onToggle, started }: { step: Step; words: string[]; reader: string; open: boolean; auto?: boolean; onToggle: () => void; started?: number }) {
  const state = stateOf(step);
  const body = `step-${step.id}-body`;
  const rows = rowsOf(step);
  const [settled, setSettled] = useState(step.status !== "running");
  useEffect(() => {
    if (step.status === "running") return;
    const t = setTimeout(() => setSettled(true), SETTLE);
    return () => clearTimeout(t);
  }, [step.status]);
  const brief = auto && !settled;
  // the open body changing height (the brief line opening out, or the query and rows arriving) glides, from the height
  // it had at the last render to the one it has now
  const inner = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const was = useRef(0);
  const glide = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const c = content.current;
    const i = inner.current;
    if (!c || !i || !open || !was.current || still()) return;
    const h = c.offsetHeight;
    if (Math.abs(h - was.current) > 4) glide.current = i.animate([{ height: `${was.current}px` }, { height: `${h}px` }], { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  }, [brief, step.status]);
  // a close while it glides: the glide gives way, so the close plays from where it is
  useLayoutEffect(() => {
    if (!open) glide.current?.cancel();
  }, [open]);
  useLayoutEffect(() => {
    was.current = content.current?.offsetHeight ?? 0;
  });
  return (
    <li className={`trace-line step tool is-${step.status}`} id={`step-${step.id}`} data-state={open ? "open" : "closed"} data-tool={step.tool}>
      <button type="button" className="tool-trigger" aria-expanded={open} aria-controls={body} onClick={onToggle}>
        <span className={`tool-kind${step.kind === "action" ? " is-action" : ""}`} aria-hidden="true">
          <Glyph d={step.kind === "action" ? "M13 3 4 14h7l-1 7 9-11h-7z" : "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5"} />
        </span>
        <span className="tool-what">
          <span className="tool-name">{step.title}</span>
          <code className="tool-id">{step.tool}</code>
          {words.length > 0 && <span className="tool-args">{words.join(" · ")}</span>}
        </span>
        <span className="tool-status">
          <ToolBadge state={state} />
          {state === "running" ? (started !== undefined ? <Elapsed since={started} /> : null) : <span className="tool-time">{state === "done" && rows > 0 && <span className="tool-rows">{plural(rows, "row")} · </span>}{ms(msOf(step))}</span>}
        </span>
        <Chevron />
      </button>
      <Reveal id={body} open={open} className="tool-body" innerRef={inner}>
        <div className="tool-content" ref={content}>
          {step.status === "error" && (
            <Section title={state === "stopped" ? "Stopped" : "Error"}>
              <p className="tool-error">{state === "stopped" ? "This lookup was stopped before it finished." : step.error}</p>
            </Section>
          )}
          <Query step={step} brief={brief} />
          {!brief && step.status === "done" && step.output !== undefined && <Result step={step} reader={reader} />}
        </div>
      </Reveal>
    </li>
  );
}
