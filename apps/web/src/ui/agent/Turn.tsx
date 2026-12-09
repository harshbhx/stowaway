// One turn on the Ask page, in the shape of AI Elements' Message: the person's question as a bubble on the right
// (with the place added to it, when the question named none); then the agent's reply on the left: the trace of its
// lookups as they stream, the visuals drawn from their rows as each finishes, an honest line about what it is
// waiting for, the answer, and what to do with it (copy, ask again, report it), then what to ask next.
import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ChatMessage, ChatMessageBubble } from "@astryxdesign/core/Chat";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { Spinner } from "@astryxdesign/core/Spinner";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { MODELS } from "../../agent/claude";
import { Markdown } from "../../agent/Markdown";
import type { Offer } from "../../agent/tools";
import { download } from "../../lib/csv";
import { plural } from "../../lib/names";
import { ArrowRight, Pin, Undo } from "../icons";
import { Pip } from "../pip/Pip";
import type { PipMood } from "../pip/pipSvg";
import { REPO } from "../Shell";
import { AnswerTrail } from "../Trail";
import { Trace, type TraceItem } from "./Trace";
import { AnswerVisuals } from "./Visuals";

export type Mode = "planner" | "claude";

export interface Turn {
  id: number;
  question: string;
  mode: Mode;
  model?: string;
  /** Claude answered with the site's key, not the visitor's */
  site?: boolean;
  /** the visitor's place, added to a question that named none (ui/agent/suggest.ts) */
  place?: { id: number; name: string };
  items: TraceItem[];
  offers: Offer[];
  answer: string | null;
  error: string | null;
  ms: number | null;
  /** when it was asked (performance.now()), for the clock while it runs; absent once restored from the session */
  started?: number;
  /** when the last lookup or note came in: what the answerer has been doing since */
  waitFrom?: number;
  /** where the answer is kept in the graph's trail, once it is */
  kept?: { session: string; turn: number };
  /** the components the answerer asked for: an A2UI-style message (agent/a2ui.ts), checked before it is drawn */
  ui?: unknown;
}

export const modelLabel = (id?: string) => MODELS.find((m) => m.id === id)?.label ?? id ?? "Claude";

export function answeredBy(t: Turn): string {
  if (t.mode === "planner") return "Answered by the built-in planner, no model involved";
  return `Answered by ${modelLabel(t.model)}${t.site ? ", on the site's key" : " with your key"}`;
}

export function OfferCard({ offer }: { offer: Offer }) {
  return offer.kind === "open" ? <Button label={offer.label} href={offer.href} endContent={<Icon icon={ArrowRight} size="sm" />} /> : <Button label={offer.label} onClick={() => download(offer.filename, offer.text)} />;
}

/** A wrong answer is reported as a GitHub issue the visitor writes and sends themselves: the question and
 *  who answered, nothing else (never a key). Correction stays one click away (Amershi et al., guideline 9). */
function wrongAnswerLink(turn: Turn): string {
  const body = `**Question**\n\n${turn.question}\n\n**Answered by**\n\n${turn.mode === "claude" ? turn.model : "the built-in planner"}\n\n**What looks wrong**\n\n`;
  return `${REPO}/issues/new?title=${encodeURIComponent("Wrong answer on Ask")}&labels=agent&body=${encodeURIComponent(body)}`;
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.trim());
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      // the browser refused: nothing to undo
    }
  };
  return <Button size="sm" variant="ghost" label={done ? "Copied" : "Copy"} tooltip="Copy the answer as text" onClick={() => void copy()} />;
}

/** Pip's face for a turn: busy while it works, glad when the newest answer is in, worried when it failed. */
function faceFor(t: Turn, latest: boolean): PipMood {
  if (t.error) return "concerned";
  if (t.answer === null) return t.items.some((i) => i.type === "step" && i.step.status === "running") ? "searching" : "thinking";
  return latest ? "happy" : "idle";
}

/** Seconds since a moment, ticking. */
function useSince(from: number | undefined): number | null {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (from === undefined) return;
    const t = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(t);
  }, [from]);
  return from === undefined ? null : Math.max(0, (now - from) / 1000);
}

/** What the answer is waiting on between lookups, said as it is: the model reading, or the planner writing. A wait
 *  that runs long says so, instead of a spinner that sits for fifteen seconds. */
function Waiting({ turn }: { turn: Turn }) {
  const s = useSince(turn.waitFrom ?? turn.started);
  const steps = turn.items.filter((i) => i.type === "step").length;
  const who = turn.mode === "claude" ? modelLabel(turn.model) : "The built-in planner";
  const what =
    turn.mode === "claude"
      ? steps ? `${who} is reading what came back and deciding what to do next` : `${who} is reading your question`
      : steps ? `${who} is writing the answer from the rows` : `${who} is reading your question`;
  return (
    <div role="status" className="ask-wait">
      <Spinner size="sm" aria-label="Working" />
      <span className="shimmer">{what}…</span>
      {s !== null && <span className="trace-clock" aria-hidden="true">{s.toFixed(1)} s</span>}
      {turn.mode === "claude" && s !== null && s > 8 && <span className="ask-wait-long">A question with several lookups can take Claude 10 to 30 seconds.</span>}
    </div>
  );
}

export function TurnView({ turn, latest, onAgain, next, onAsk }: { turn: Turn; latest: boolean; onAgain?: (t: Turn) => void; next?: string[]; onAsk?: (q: string) => void }) {
  const [reveal, setReveal] = useState<{ id: string; n: number } | null>(null);
  // on a phone the reply takes the full width: Pip moves from a column of its own to beside the name
  const narrow = useMediaQuery("(max-width: 720px)");
  const running = turn.answer === null && !turn.error;
  const steps = turn.items.filter((i) => i.type === "step").length;
  const stepRunning = turn.items.some((i) => i.type === "step" && i.step.status === "running");
  const reader = turn.mode === "claude" ? `What went back to ${modelLabel(turn.model)}` : "What the planner read";
  const show = (id: string) => setReveal((r) => ({ id, n: (r?.n ?? 0) + 1 }));
  return (
    <article className="ask-turn" aria-label={`Question: ${turn.question}`}>
      <ChatMessage sender="user">
        <div className="ask-q">
          <ChatMessageBubble><span className="visually-hidden">You asked: </span>{turn.question}</ChatMessageBubble>
          {turn.place && <span className="ask-q-place"><Icon icon={Pin} size="xsm" color="inherit" />Asked about {turn.place.name}, your place</span>}
        </div>
      </ChatMessage>
      <ChatMessage
        sender="assistant"
        name={narrow ? <span className="ask-name"><Pip mood={faceFor(turn, latest)} size={24} className={running ? "pip-alive pip-busy" : undefined} />STOWAWAY</span> : "STOWAWAY"}
        avatar={narrow ? undefined : <Pip mood={faceFor(turn, latest)} size={36} className={running ? "ask-avatar pip-alive pip-busy" : latest ? "ask-avatar pip-alive" : "ask-avatar"} />}
      >
        <div className="ask-reply">
          <Trace items={turn.items} running={running} ms={turn.ms} since={turn.started} reader={reader} reveal={reveal} />
          <AnswerVisuals items={turn.items} ui={turn.ui} answered={turn.answer !== null} onReveal={show} />
          {turn.error ? (
            <div className="ask-failed">
              <Banner status="warning" title="No answer this time" description={turn.error} />
              {onAgain && <div className="ask-actions"><Button size="sm" variant="ghost" label="Ask again" icon={<Icon icon={Undo} size="sm" />} tooltip="Ask the same question again" onClick={() => onAgain(turn)} /></div>}
            </div>
          ) : turn.answer === null ? (
            !stepRunning && <Waiting turn={turn} />
          ) : (
            <div className="ask-answer" aria-live="polite">
              <Markdown text={turn.answer} />
              {turn.offers.length > 0 && <div className="ask-offers">{turn.offers.map((o, i) => <OfferCard key={i} offer={o} />)}</div>}
              <div className="ask-actions">
                <CopyButton text={turn.answer} />
                {onAgain && <Button size="sm" variant="ghost" label="Ask again" icon={<Icon icon={Undo} size="sm" />} tooltip="Ask the same question again" onClick={() => onAgain(turn)} />}
                <Link href={wrongAnswerLink(turn)} target="_blank" rel="noreferrer" color="secondary">Answer looks wrong? Tell us</Link>
              </div>
              <div className="ask-by">
                {answeredBy(turn)}{turn.ms !== null ? `, in ${(turn.ms / 1000).toFixed(1)} s` : ""}{steps ? `, from ${plural(steps, "lookup")}` : ""}. Every number above came from the lookups listed.
              </div>
            </div>
          )}
          {turn.kept && <AnswerTrail session={turn.kept.session} turn={turn.kept.turn} question={turn.question} />}
          {latest && next && next.length > 0 && onAsk && (
            <section className="ask-next" aria-label="Ask next">
              <span className="ask-next-k">Ask next</span>
              <ul>
                {next.map((q) => (
                  <li key={q}><button type="button" className="ask-chip" onClick={() => onAsk(q)}><span>{q}</span><Icon icon={ArrowRight} size="xsm" color="inherit" /></button></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </ChatMessage>
    </article>
  );
}
