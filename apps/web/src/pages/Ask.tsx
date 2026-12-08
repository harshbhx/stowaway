import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { ChatComposer, ChatComposerInput, ChatMessage, ChatMessageBubble, ChatMessageList, ChatToolCalls, type ChatToolCallItem } from "@astryxdesign/core/Chat";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { StackItem } from "@astryxdesign/core/Stack";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import { MODELS, runClaude, type Message } from "../agent/claude";
import { Markdown } from "../agent/Markdown";
import { runPlanner } from "../agent/planner";
import { localShortlist } from "../agent/shortlist";
import type { AgentEvent, Step } from "../agent/steps";
import { sessionId, TrailRecorder } from "../agent/trail";
import { AnswerTrail, TrailSummary } from "../ui/Trail";
import type { Offer, ToolContext } from "../agent/tools";
import { download, shortlistCsv } from "../lib/csv";
import { usePlaces } from "../lib/data";
import { useHome } from "../lib/place";
import { AppPage } from "../ui/app/AppPage";
import { A } from "../ui/kit";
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
  /** where the answer is kept in the graph's trail, once it is */
  kept?: { session: string; turn: number };
}

const KEY_STORE = "stowaway.anthropic-key";

function readKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORE) ?? "";
  } catch {
    return "";
  }
}

/** One lookup as Astryx shows a tool call: its title, the call, its status and time, and the Cypher behind it. */
function toolCall(step: Step): ChatToolCallItem {
  const rows = step.queries.reduce((a, q) => a + q.rows, 0);
  const ms = step.queries.reduce((a, q) => a + q.ms, 0);
  const args = Object.entries(step.input)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.length}]` : typeof v === "object" ? "{…}" : String(v).slice(0, 60)}`)
    .join(", ");
  return {
    key: step.id,
    name: step.tool,
    target: step.title,
    status: step.status === "running" ? "running" : step.status === "error" ? "error" : "complete",
    duration: step.status === "done" && step.queries.length ? `${ms.toFixed(0)} ms` : undefined,
    stats: step.status === "done" ? (step.queries.length ? `${step.queries.length} ${step.queries.length === 1 ? "query" : "queries"}, ${rows.toLocaleString()} ${rows === 1 ? "row" : "rows"}` : step.kind === "action" ? "done in this tab" : "read in this tab") : undefined,
    errorMessage: step.status === "error" ? `Refused: ${step.error}` : undefined,
    resultDetail: !args && !step.queries.length ? undefined : (
      <VStack gap={2}>
        {args && <Text type="supporting" color="secondary">Asked with {args}</Text>}
        {step.queries.map((q, i) => <QueryStrip key={i} result={q} />)}
      </VStack>
    ),
  };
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
  const by = turn.mode === "claude" ? `Answered by ${MODELS.find((m) => m.id === turn.model)?.label ?? turn.model} with your key` : "Answered by the built-in planner, no model involved";
  return (
    <article className="ask-turn" aria-label={`Question: ${turn.question}`}>
      <VStack gap={4}>
        <ChatMessage sender="user">
          <ChatMessageBubble><span className="visually-hidden">You asked: </span>{turn.question}</ChatMessageBubble>
        </ChatMessage>
        <ChatMessage sender="assistant" name="STOWAWAY">
          <VStack gap={3}>
            {turn.steps.length > 0 && (
              <section className="ask-log" aria-label="What it looked up in the records">
                <ChatToolCalls calls={turn.steps.map(toolCall)} label="What it looked up in the records" defaultIsExpanded />
              </section>
            )}
            {turn.notes.map((t, i) => <div key={i} className="ask-note"><Text type="supporting" color="secondary">{t}</Text></div>)}
            {turn.error ? (
              <HStack gap={3} vAlign="center"><Pip mood="concerned" size={40} /><StackItem size="fill"><Banner status="warning" title="No answer this time" description={turn.error} /></StackItem></HStack>
            ) : turn.answer === null ? (
              <div role="status"><HStack gap={3} vAlign="center"><Pip mood="thinking" size={40} /><Text type="body" color="secondary">{turn.mode === "claude" ? "Claude is looking things up in the records…" : "Looking things up in the records…"}</Text></HStack></div>
            ) : (
              <div className="ask-answer" aria-live="polite">
                <Card>
                  <VStack gap={4}>
                    <Markdown text={turn.answer} />
                    {turn.offers.length > 0 && <HStack gap={2} wrap="wrap">{turn.offers.map((o, i) => <OfferCard key={i} offer={o} />)}</HStack>}
                    <Divider />
                    <div className="ask-by">
                      <Text type="supporting" color="secondary">
                        {by}{turn.ms !== null ? `, in ${(turn.ms / 1000).toFixed(1)} s` : ""}. Every number above came from the lookups listed.{" "}
                        <Link href={wrongAnswerLink(turn)} target="_blank" rel="noreferrer">Answer looks wrong? Tell us</Link>
                      </Text>
                    </div>
                  </VStack>
                </Card>
              </div>
            )}
            {turn.kept && <AnswerTrail session={turn.kept.session} turn={turn.kept.turn} question={turn.question} />}
          </VStack>
        </ChatMessage>
      </VStack>
    </article>
  );
}

function Shortlist() {
  const stable = useSyncExternalStore(localShortlist.subscribe, localShortlist.list, localShortlist.list);
  return (
    <VStack gap={2}>
      <Heading level={4} accessibilityLevel={2}>Your shortlist</Heading>
      {stable.length === 0 ? (
        <Text type="supporting" color="secondary">Empty. Press <i>Add to shortlist</i> beside a species on any watch list, or ask Claude to, for example <i>"add the top three for India to my shortlist"</i>.</Text>
      ) : (
        <>
          <div className="ask-short">
            <List hasDividers density="compact">
              {stable.map((it) => (
                <ListItem
                  key={`${it.species_id}-${it.place_id}`}
                  label={it.common ?? <i>{it.name}</i>}
                  description={<Text type="supporting" color="secondary">{it.common && <><i>{it.name}</i>, </>}for {it.place}{it.note ? `: ${it.note}` : ""}</Text>}
                  endContent={<Button size="sm" variant="ghost" label="Remove" tooltip={`Remove ${it.name} for ${it.place}`} onClick={() => localShortlist.remove(it.species_id, it.place_id)} />}
                />
              ))}
            </List>
          </div>
          <div><Button size="sm" label="Save as CSV" onClick={() => download("stowaway-shortlist.csv", shortlistCsv(stable))} /></div>
        </>
      )}
      <Text type="supporting" color="secondary">Kept in this browser only.</Text>
    </VStack>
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
  // one session of the trail per conversation: "Start over" begins a new one
  const recorder = useRef<TrailRecorder | null>(null);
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
    const trail = (recorder.current ??= new TrailRecorder(engine.trail, sessionId(), "site"));
    const turnNo = trail.begin(q, how, how === "claude" ? model : null);
    const emit = (e: AgentEvent) => {
      update(id, (t) =>
        e.type === "step" ? { ...t, steps: t.steps.some((s) => s.id === e.step.id) ? t.steps.map((s) => (s.id === e.step.id ? e.step : s)) : [...t.steps, e.step] }
        : e.type === "note" ? { ...t, notes: [...t.notes, e.text] }
        : { ...t, answer: e.text, ms: performance.now() - t0 },
      );
      // the answer is kept with a link to each lookup it was written from; then it can be read back
      if (e.type === "answer") void trail.answer(e.text, performance.now() - t0).then((ok) => ok && update(id, (t) => ({ ...t, kept: { session: trail.session, turn: turnNo } })));
    };
    const ctx: ToolContext = { host: engine, shortlist: localShortlist, baseUrl: "", offer: (o) => update(id, (t) => ({ ...t, offers: [...t.offers, o] })), trail };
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

  const side = (
    <VStack gap={6}>
      <VStack gap={3}>
        <Heading level={4} accessibilityLevel={2}>Who answers</Heading>
        <SegmentedControl label="Who answers" value={mode} onChange={(v) => setMode(v as Mode)} layout="fill" size="sm">
          <SegmentedControlItem value="planner" label="Built-in, no key" />
          <SegmentedControlItem value="claude" label="Claude, your key" />
        </SegmentedControl>
        {mode === "planner" ? (
          <Text type="supporting" color="secondary">A fixed plan reads your question for a place, a species, a year and a group, calls the same tools Claude would, and writes the answer from their rows. It handles the common questions; for anything else, use Claude.</Text>
        ) : (
          <VStack gap={3}>
            <Selector label="Model" options={MODELS.map((m) => ({ value: m.id, label: m.label, description: m.note }))} value={model} onChange={(v) => v && setModel(v)} width="100%" />
            <TextInput label="Anthropic API key" type="password" value={key} onChange={(v) => setKey(v)} placeholder="sk-ant-…" autoComplete="off" hasSpellCheck={false} width="100%" status={key && !keyOk ? { type: "error", message: "Anthropic keys start with sk-ant-" } : undefined} />
            <Switch label="Keep it until this tab closes" value={remember} onChange={setRemember} size="sm" />
            <Text type="supporting" color="secondary">Provider: Anthropic. Your key goes from this tab straight to api.anthropic.com and nowhere else: STOWAWAY has no server. Claude sees only the compact results of the tools it calls. Usage is billed to your Anthropic account.</Text>
          </VStack>
        )}
      </VStack>
      <Divider />
      <Shortlist />
      <Divider />
      <TrailSummary />
      <Divider />
      <VStack gap={2}>
        <Heading level={4} accessibilityLevel={2}>Use it from your own agent</Heading>
        <Text type="supporting" color="secondary">The same tools run as an MCP server for Claude Desktop, Claude Code, Cursor or any MCP client. <A href="/docs/agents">Set it up</A>, or read <A href="/llms.txt">llms.txt</A>.</Text>
      </VStack>
    </VStack>
  );

  const hint = !info ? `Loading the graph: ${stage.label}` : mode === "claude" && !keyOk ? "Add your Anthropic API key to ask Claude, or switch to the built-in planner." : "Enter to ask, Shift+Enter for a new line.";

  return (
    <AppPage
      title="Ask STOWAWAY"
      description="Ask in your own words. An agent looks the answer up in the records in this tab and lists every lookup, so you can check it. It can also act for you: run a what-if, prepare a CSV, open the right list, or keep a shortlist."
      panel={{ label: "Who answers, and your shortlist", content: side, isOpen: false, onClose: () => {}, inlineOnNarrow: true }}
    >
      <VStack gap={6} padding={4}>
        <Guide id="ask" mood="thinking" title="What the agent knows, and what it doesn't">
          <Text type="body">It answers only from STOWAWAY's records: which species were first recorded where, and when, and the routes learned from them. It can be wrong, so every number in an answer comes from a lookup listed above it. It can't tell you how harmful a species is, or what to spray; your plant-protection office can.</Text>
        </Guide>
        {turns.length === 0 && (
          <VStack gap={3}>
            <Heading level={4} accessibilityLevel={2}>Try one of these</Heading>
            <Grid columns={{ minWidth: 280, max: 2, repeat: "fit" }} gap={2}>
              {examplesFor(the(home.place?.name ?? "India")).map((e) => (
                <ClickableCard key={e} label={e} isDisabled={!info || !places || busy} onClick={() => void ask(e, mode === "claude" && !keyOk ? "planner" : mode)}>
                  <Text type="body">{e}</Text>
                </ClickableCard>
              ))}
            </Grid>
          </VStack>
        )}
        {turns.length > 0 && (
          <ChatMessageList gap={6} align="top" isStreaming={busy}>
            {turns.map((t) => <TurnView key={t.id} turn={t} />)}
          </ChatMessageList>
        )}
        <div ref={bottom} />
        <VStack gap={2}>
          <ChatComposer
            value={question}
            onChange={setQuestion}
            onSubmit={(v) => void ask(v)}
            onStop={() => abort.current?.abort()}
            isStopShown={busy && mode === "claude"}
            isDisabled={!info || !places || busy || (mode === "claude" && !keyOk)}
            placeholder="Which insects could reach Kenya? Why is the red palm weevil on the USA's list?"
            input={<ChatComposerInput label="Your question" value={question} onChange={setQuestion} onSubmit={(v) => void ask(v)} isDisabled={!info || !places || busy || (mode === "claude" && !keyOk)} placeholder="Which insects could reach Kenya? Why is the red palm weevil on the USA's list?" />}
            headerContext={<Text type="supporting" color="secondary">{mode === "claude" ? MODELS.find((m) => m.id === model)?.label : "Built-in planner"}</Text>}
            footerActions={turns.length > 0 && !busy ? <Button size="sm" variant="ghost" label="Start over" onClick={() => { setTurns([]); setHistory([]); recorder.current = null; }} /> : undefined}
          />
          <div role="status"><Text type="supporting" color="secondary">{hint}</Text></div>
          <div className="ask-scope"><Text type="supporting" color="secondary">Answers come only from STOWAWAY's records and can be wrong. Check the lookups listed with each answer; for harm or control of a species, ask your plant-protection office.</Text></div>
        </VStack>
      </VStack>
    </AppPage>
  );
}
