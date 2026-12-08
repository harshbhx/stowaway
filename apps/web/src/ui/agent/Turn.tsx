// One turn on the Ask page, in the shape of AI Elements' Message: the person's question as a bubble on the
// right; Pip's reply on the left with the trace of its lookups, the answer as plain text, and its actions
// (copy, ask again, report a wrong answer) under it. Built from Astryx's chat parts.
import { useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ChatMessage, ChatMessageBubble } from "@astryxdesign/core/Chat";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { MODELS } from "../../agent/claude";
import { Markdown } from "../../agent/Markdown";
import type { Offer } from "../../agent/tools";
import { download } from "../../lib/csv";
import { plural } from "../../lib/names";
import { Pip } from "../pip/Pip";
import type { PipMood } from "../pip/pipSvg";
import { REPO } from "../Shell";
import { AnswerTrail } from "../Trail";
import { Elapsed, Trace, type TraceItem } from "./Trace";

export type Mode = "planner" | "claude";

export interface Turn {
  id: number;
  question: string;
  mode: Mode;
  model?: string;
  /** Claude answered with the site's key, not the visitor's */
  site?: boolean;
  items: TraceItem[];
  offers: Offer[];
  answer: string | null;
  error: string | null;
  ms: number | null;
  /** when it was asked (performance.now()), for the clock while it runs */
  started?: number;
  /** where the answer is kept in the graph's trail, once it is */
  kept?: { session: string; turn: number };
}

export const modelLabel = (id?: string) => MODELS.find((m) => m.id === id)?.label ?? id ?? "Claude";

export function answeredBy(t: Turn): string {
  if (t.mode === "planner") return "Answered by the built-in planner, no model involved";
  return `Answered by ${modelLabel(t.model)}${t.site ? ", on the site's key" : " with your key"}`;
}

export function OfferCard({ offer }: { offer: Offer }) {
  return offer.kind === "open" ? <Button label={offer.label} href={offer.href} /> : <Button label={offer.label} onClick={() => download(offer.filename, offer.text)} />;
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
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1800);
    } catch {
      // the browser refused: nothing to undo
    }
  };
  return <Button size="sm" variant="ghost" label={done ? "Copied" : "Copy"} tooltip="Copy the answer" onClick={() => void copy()} />;
}

/** Pip's face for a turn: busy while it works, glad when the newest answer is in, worried when it failed. */
function faceFor(t: Turn, latest: boolean): PipMood {
  if (t.error) return "concerned";
  if (t.answer === null) return t.items.some((i) => i.type === "step" && i.step.status === "running") ? "searching" : "thinking";
  return latest ? "happy" : "idle";
}

export function TurnView({ turn, latest, onAgain }: { turn: Turn; latest: boolean; onAgain?: (t: Turn) => void }) {
  const running = turn.answer === null && !turn.error;
  const steps = turn.items.filter((i) => i.type === "step").length;
  return (
    <article className="ask-turn" aria-label={`Question: ${turn.question}`}>
      <VStack gap={4}>
        <ChatMessage sender="user">
          <ChatMessageBubble><span className="visually-hidden">You asked: </span>{turn.question}</ChatMessageBubble>
        </ChatMessage>
        <ChatMessage sender="assistant" name="STOWAWAY" avatar={<Pip mood={faceFor(turn, latest)} size={36} className={running ? "ask-avatar pip-alive pip-busy" : latest ? "ask-avatar pip-alive" : "ask-avatar"} />}>
          <VStack gap={3}>
            <Trace items={turn.items} running={running} ms={turn.ms} since={turn.started} />
            {turn.error ? (
              <VStack gap={2}>
                <Banner status="warning" title="No answer this time" description={turn.error} />
                {onAgain && <div className="ask-actions"><Button size="sm" variant="ghost" label="Ask again" tooltip="Ask the same question again" onClick={() => onAgain(turn)} /></div>}
              </VStack>
            ) : turn.answer === null ? (
              turn.items.length === 0 && (
                <div role="status" className="ask-wait">
                  <HStack gap={2} vAlign="center"><Spinner size="sm" aria-label="Working" /><span className="shimmer"><Text type="supporting" color="secondary">{turn.mode === "claude" ? "Claude is reading your question…" : "Reading your question…"}</Text></span>{turn.started !== undefined && <Elapsed since={turn.started} />}</HStack>
                </div>
              )
            ) : (
              <div className="ask-answer" aria-live="polite">
                <VStack gap={3}>
                  <Markdown text={turn.answer} />
                  {turn.offers.length > 0 && <HStack gap={2} wrap="wrap">{turn.offers.map((o, i) => <OfferCard key={i} offer={o} />)}</HStack>}
                  <div className="ask-actions">
                    <HStack gap={1} vAlign="center" wrap="wrap">
                      <CopyButton text={turn.answer} />
                      {onAgain && <Button size="sm" variant="ghost" label="Ask again" tooltip="Ask the same question again" onClick={() => onAgain(turn)} />}
                      <Text type="supporting" color="secondary"><Link href={wrongAnswerLink(turn)} target="_blank" rel="noreferrer">Answer looks wrong? Tell us</Link></Text>
                    </HStack>
                  </div>
                  <div className="ask-by">
                    <Text type="supporting" color="secondary">
                      {answeredBy(turn)}{turn.ms !== null ? `, in ${(turn.ms / 1000).toFixed(1)} s` : ""}{steps ? `, from ${plural(steps, "lookup")}` : ""}. Every number above came from the lookups listed.
                    </Text>
                  </div>
                </VStack>
              </div>
            )}
            {turn.kept && <AnswerTrail session={turn.kept.session} turn={turn.kept.turn} question={turn.question} />}
          </VStack>
        </ChatMessage>
      </VStack>
    </article>
  );
}
