import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { engine, useEngine } from "../engine/client";
import { MODELS, runClaude, type Message } from "../agent/claude";
import { Markdown } from "../agent/Markdown";
import { runPlanner } from "../agent/planner";
import { localShortlist } from "../agent/shortlist";
import type { AgentEvent, Step } from "../agent/steps";
import type { Offer, ToolContext } from "../agent/tools";
import { download, shortlistCsv } from "../lib/csv";
import { usePlaces } from "../lib/data";
import { useHome } from "../lib/place";
import { A, Note, PageHead } from "../ui/kit";
import { REPO } from "../ui/Shell";
import { Guide } from "../ui/pip/Guide";
import { Pip } from "../ui/pip/Pip";
import { QueryStrip } from "../ui/query";
import "../styles/ask.css";
import { the } from "../lib/names";

const examplesFor = (place: string) => [
  `What should ${place} watch for next?`,
  "Why is the Asian tiger mosquito on Spain's list in 2000?",
  "Was the insect list for Spain in 2000 right?",
  "Where will the brown marmorated stink bug turn up next?",
  `Which plants could reach ${place}?`,
];

type Mode = "planner" | "claude";

interface Turn {
  id: number;
  question: string;
  mode: Mode;
  model?: string;
  steps: Step[];
  notes: string[];
  offers: Offer[];
  answer: string | null;
  error: string | null;
  ms: number | null;
}

const KEY_STORE = "stowaway.anthropic-key";

function readKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORE) ?? "";
  } catch {
    return "";
  }
}

function StepLine({ step, n }: { step: Step; n: number }) {
  const [open, setOpen] = useState(false);
  const rows = step.queries.reduce((a, q) => a + q.rows, 0);
  const ms = step.queries.reduce((a, q) => a + q.ms, 0);
  const args = Object.entries(step.input)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.length}]` : typeof v === "object" ? "{…}" : String(v).slice(0, 60)}`)
    .join(", ");
  return (
    <li className={`ask-step ${step.status}${step.kind === "action" ? " action" : ""}`}>
      <span className="ask-step-n" aria-hidden="true">{n}</span>
      <div className="ask-step-body">
        <div className="ask-step-head">
          <b>{step.title}</b>
          <code>{step.tool}({args})</code>
        </div>
        <div className="ask-step-meta small quiet">
          {step.status === "running" ? "Running in Relate…"
          : step.status === "error" ? <span className="ask-err">Refused: {step.error}</span>
          : step.queries.length ? (
            <button type="button" className="linklike" aria-expanded={open} onClick={() => setOpen(!open)}>
              {step.queries.length} {step.queries.length === 1 ? "query" : "queries"}, {rows.toLocaleString()} {rows === 1 ? "row" : "rows"} in {ms.toFixed(0)} ms. {open ? "Hide" : "Show"} the Cypher
            </button>
          ) : step.kind === "action" ? "Done in this tab" : "Read in this tab"}
        </div>
        {open && (
          <div className="ask-queries">
            {step.queries.map((q, i) => (
              <QueryStrip key={i} result={q} />
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

function OfferCard({ offer }: { offer: Offer }) {
  return offer.kind === "open" ? (
    <Button label={offer.label} href={offer.href} />
  ) : (
    <Button label={offer.label} onClick={() => download(offer.filename, offer.text)} />
  );
}

/** A wrong answer is reported as a GitHub issue the visitor writes and sends themselves: the question and
 *  who answered, nothing else (never a key). Correction stays one click away (Amershi et al., guideline 9). */
function wrongAnswerLink(turn: Turn): string {
  const body = `**Question**\n\n${turn.question}\n\n**Answered by**\n\n${turn.mode === "claude" ? turn.model : "the built-in planner"}\n\n**What looks wrong**\n\n`;
  return `${REPO}/issues/new?title=${encodeURIComponent("Wrong answer on Ask")}&labels=agent&body=${encodeURIComponent(body)}`;
}

function TurnView({ turn }: { turn: Turn }) {
  let n = 0;
  return (
    <article className="ask-turn" aria-label={`Question: ${turn.question}`}>
      <p className="ask-q"><span className="visually-hidden">You asked: </span>{turn.question}</p>
      {turn.steps.length > 0 && (
        <section className="ask-log" aria-labelledby={`log-${turn.id}`}>
          <p className="ask-log-h" id={`log-${turn.id}`}>What it looked up in the records</p>
          <ol className="ask-steps">{turn.steps.map((s) => <StepLine key={s.id} step={s} n={++n} />)}</ol>
        </section>
      )}
      {turn.notes.map((t, i) => <p key={i} className="ask-note small quiet">{t}</p>)}
      {turn.error ? (
        <div className="ask-wait"><Pip mood="concerned" size={40} /><Note tone="caution" title="No answer this time">{turn.error}</Note></div>
      ) : turn.answer === null ? (
        <p className="ask-wait small quiet" role="status"><Pip mood="thinking" size={40} />{turn.mode === "claude" ? "Claude is looking things up in the records…" : "Looking things up in the records…"}</p>
      ) : (
        <div className="ask-answer" aria-live="polite">
          <Markdown text={turn.answer} />
          {turn.offers.length > 0 && <HStack gap={2} wrap="wrap">{turn.offers.map((o, i) => <OfferCard key={i} offer={o} />)}</HStack>}
          <p className="ask-by small quiet">
            {turn.mode === "claude" ? `Answered by ${MODELS.find((m) => m.id === turn.model)?.label ?? turn.model} with your key` : "Answered by the built-in planner, no model involved"}
            {turn.ms !== null ? `, in ${(turn.ms / 1000).toFixed(1)} s` : ""}. Every number above came from the lookups listed.{" "}
            <a href={wrongAnswerLink(turn)} target="_blank" rel="noreferrer">Answer looks wrong? Tell us</a>
          </p>
        </div>
      )}
    </article>
  );
}

function Shortlist() {
  const stable = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  return (
    <section className="panel ask-side" aria-labelledby="shortlist">
      <h2 className="h3" id="shortlist">Your shortlist</h2>
      {stable.length === 0 ? (
        <p className="small quiet">Empty. Press <i>Add to shortlist</i> beside a species on any watch list, or ask Claude to, for example <i>"add the top three for India to my shortlist"</i>.</p>
      ) : (
        <>
          <ul className="ask-short">
            {stable.map((it) => (
              <li key={`${it.species_id}-${it.place_id}`}>
                <span>
                  <i>{it.name}</i>{it.common ? `, ${it.common}` : ""}
                  <span className="small quiet"> for {it.place}{it.note ? `: ${it.note}` : ""}</span>
                </span>
                <button type="button" className="linklike small" onClick={() => localShortlist.remove(it.species_id, it.place_id)} aria-label={`Remove ${it.name} for ${it.place}`}>Remove</button>
              </li>
            ))}
          </ul>
          <Button size="sm" label="Save as CSV" onClick={() => download("stowaway-shortlist.csv", shortlistCsv(stable))} />
        </>
      )}
      <p className="small quiet">Kept in this browser only.</p>
    </section>
  );
}

export function Ask() {
  const { info, stage } = useEngine();
  const places = usePlaces();
  const home = useHome();
  const [sp, setSp] = useSearchParams();
  const [question, setQuestion] = useState(sp.get("q") ?? "");
  const [mode, setMode] = useState<Mode>("planner");
  const [model, setModel] = useState<string>(MODELS[0].id);
  const [key, setKey] = useState(readKey);
  const [remember, setRemember] = useState(() => readKey() !== "");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [history, setHistory] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const asked = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      if (remember && key) sessionStorage.setItem(KEY_STORE, key);
      else sessionStorage.removeItem(KEY_STORE);
    } catch {
      // storage refused: the key lasts as long as this page
    }
  }, [remember, key]);

  const update = (id: number, f: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === id ? f(t) : t)));

  async function ask(text: string, how: Mode = mode) {
    const q = text.trim();
    if (!q || busy || !places || !info) return;
    if (how === "claude" && !/^sk-ant-/.test(key.trim())) return;
    const id = Date.now();
    const t0 = performance.now();
    setTurns((ts) => [...ts, { id, question: q, mode: how, model: how === "claude" ? model : undefined, steps: [], notes: [], offers: [], answer: null, error: null, ms: null }]);
    setQuestion("");
    setBusy(true);
    const emit = (e: AgentEvent) =>
      update(id, (t) =>
        e.type === "step" ? { ...t, steps: t.steps.some((s) => s.id === e.step.id) ? t.steps.map((s) => (s.id === e.step.id ? e.step : s)) : [...t.steps, e.step] }
        : e.type === "note" ? { ...t, notes: [...t.notes, e.text] }
        : { ...t, answer: e.text, ms: performance.now() - t0 },
      );
    const ctx: ToolContext = { host: engine, shortlist: localShortlist, baseUrl: "", offer: (o) => update(id, (t) => ({ ...t, offers: [...t.offers, o] })) };
    try {
      if (how === "claude") {
        abort.current = new AbortController();
        const next = await runClaude({ key: key.trim(), model, history, question: q, ctx, emit, signal: abort.current.signal });
        setHistory(next);
      } else {
        await runPlanner(q, places, ctx, emit);
      }
    } catch (e) {
      const err = e as Error;
      update(id, (t) => ({ ...t, error: err.name === "AbortError" ? "Stopped." : err.message }));
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  // a link can carry a question (?q=): answer it with the built-in planner once the graph is ready
  useEffect(() => {
    const q = sp.get("q");
    if (q && info && places && !asked.current) {
      asked.current = true;
      void ask(q, "planner");
      const next = new URLSearchParams(sp);
      next.delete("q");
      setSp(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, places]);

  // follow a new answer down; on arrival, with nothing asked yet, stay at the top so the page's title shows
  useEffect(() => {
    if (turns.length) bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length]);

  const keyOk = /^sk-ant-/.test(key.trim());
  const canAsk = !!info && !!places && !busy && question.trim().length > 0 && (mode === "planner" || keyOk);

  return (
    <>
      <PageHead title="Ask STOWAWAY">
        Ask in your own words. An agent looks the answer up in the records in this tab and lists every lookup, so you can check it. It can also act for you: run a what-if, prepare a CSV, open the right list, or keep a shortlist.
      </PageHead>
      <div className="wrap deck">
        <div className="deck-main">
          <Guide id="ask" mood="thinking" title="What the agent knows, and what it doesn't">
            <p>It answers only from STOWAWAY's records: which species were first recorded where, and when, and the routes learned from them. It can be wrong, so every number in an answer comes from a lookup listed above it. It can't tell you how harmful a species is, or what to spray; your plant-protection office can.</p>
          </Guide>
          {turns.length === 0 && (
            <section className="ask-empty" aria-labelledby="try">
              <h2 className="h3" id="try">Try one of these</h2>
              <ul className="ask-examples">
                {examplesFor(the(home.place?.name ?? "India")).map((e) => (
                  <li key={e}>
                    <button type="button" className="ask-example" disabled={!info || !places || busy} onClick={() => void ask(e, mode === "claude" && !keyOk ? "planner" : mode)}>{e}</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="ask-thread">{turns.map((t) => <TurnView key={t.id} turn={t} />)}</div>
          <div ref={bottom} />
          <form
            className="ask-box"
            onSubmit={(e) => {
              e.preventDefault();
              void ask(question);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && (e.target as HTMLElement).tagName === "TEXTAREA") {
                e.preventDefault();
                void ask(question);
              }
            }}
          >
            <TextArea
              label="Your question"
              value={question}
              onChange={(v) => setQuestion(v)}
              placeholder="Which insects could reach Kenya? Why is the red palm weevil on the USA's list?"
              rows={2}
              maxLength={600}
            />
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Button type="submit" variant="primary" label={busy ? "Answering…" : "Ask"} isDisabled={!canAsk} />
              {busy && mode === "claude" && <Button label="Stop" onClick={() => abort.current?.abort()} />}
              {turns.length > 0 && !busy && <Button variant="ghost" label="Start over" onClick={() => { setTurns([]); setHistory([]); }} />}
              <span className="small quiet" role="status">
                {!info ? `Loading the graph: ${stage.label}` : mode === "claude" && !keyOk ? "Add your Anthropic API key to ask Claude, or switch to the built-in planner." : "Enter to ask, Shift+Enter for a new line."}
              </span>
            </HStack>
            <p className="ask-scope small quiet">Answers come only from STOWAWAY's records and can be wrong. Check the lookups listed with each answer; for harm or control of a species, ask your plant-protection office.</p>
          </form>
        </div>
        <aside style={{ display: "grid", gap: 16 }}>
          <section className="panel ask-side" aria-labelledby="who">
            <h2 className="h3" id="who">Who answers</h2>
            <SegmentedControl label="Who answers" value={mode} onChange={(v) => setMode(v as Mode)} layout="fill" size="sm">
              <SegmentedControlItem value="planner" label="Built-in, no key" />
              <SegmentedControlItem value="claude" label="Claude, your key" />
            </SegmentedControl>
            {mode === "planner" ? (
              <p className="small quiet">
                A fixed plan reads your question for a place, a species, a year and a group, calls the same tools Claude would, and writes the answer from their rows. It handles the common questions; for anything else, use Claude.
              </p>
            ) : (
              <div style={{ display: "grid", gap: 12 }}>
                <Selector label="Model" options={MODELS.map((m) => ({ value: m.id, label: m.label, description: m.note }))} value={model} onChange={(v) => v && setModel(v)} width="100%" />
                <TextInput label="Anthropic API key" type="password" value={key} onChange={(v) => setKey(v)} placeholder="sk-ant-…" autoComplete="off" hasSpellCheck={false} width="100%" status={key && !keyOk ? { type: "error", message: "Anthropic keys start with sk-ant-" } : undefined} />
                <Switch label="Keep it until this tab closes" value={remember} onChange={setRemember} size="sm" />
                <p className="small quiet">
                  Provider: Anthropic. Your key goes from this tab straight to api.anthropic.com and nowhere else: STOWAWAY has no server. Claude sees only the compact results of the tools it calls. Usage is billed to your Anthropic account.
                </p>
              </div>
            )}
          </section>
          <Shortlist />
          <section className="panel ask-side" aria-labelledby="own">
            <h2 className="h3" id="own">Use it from your own agent</h2>
            <p className="small quiet">The same tools run as an MCP server for Claude Desktop, Claude Code, Cursor or any MCP client. <A href="/docs/agents">Set it up</A>, or read <A href="/llms.txt">llms.txt</A>.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
