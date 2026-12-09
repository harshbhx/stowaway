// Ask Pip: a side drawer, on every app page, where Pip explains what something means. A word STOWAWAY uses is
// answered at once from its word list (lib/words.ts), with no model. Anything else goes to Claude (the site's
// key, or the visitor's own key from the Ask page), which can look things up with the same tools as the Ask
// page; every lookup shows in a trace and is kept in the agent's trail. Without Claude, Pip says so and
// points to the Ask page and the word list. The drawer leaves the page usable, so the visitor can keep
// selecting words; on a phone it covers the screen.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocation } from "react-router-dom";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { ChatComposer, ChatComposerInput, ChatMessage, type ChatComposerInputHandle, ChatMessageBubble, ChatMessageList } from "@astryxdesign/core/Chat";
import { Drawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { HStack } from "@astryxdesign/core/HStack";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ClaudeError, MODELS, runClaude, siteClaude, type Auth, type Message } from "../../agent/claude";
import { extract, parse } from "../../agent/a2ui";
import { explainPrompt, plainAnswer, plainWord, wordFor } from "../../agent/explain";
import { Markdown } from "../../agent/Markdown";
import { localShortlist } from "../../agent/shortlist";
import type { AgentEvent } from "../../agent/steps";
import type { AgentHost, Offer, ToolContext } from "../../agent/tools";
import { sessionId, TrailRecorder } from "../../agent/trail";
import { engine, useEngineStatus } from "../../engine/client";
import { WORDS } from "../../lib/words";
import { OfferCard } from "../agent/Turn";
import { Trace, type TraceItem } from "../agent/Trace";
import { AnswerVisuals } from "../agent/Visuals";
import { A } from "../kit";
import { Pip } from "./Pip";
import { Bar } from "../app/Progress";
import type { PipMood } from "./pipSvg";
import { GREETINGS, lineFor, pip, SUGGESTIONS, usePip } from "./voice";
import "../../styles/ask.css";

const KEY_STORE = "stowaway.anthropic-key";
/** Short explanations need a fast model; the history is trimmed so a long chat stays cheap. */
const PREFER = "claude-haiku-5-5";
const KEEP = 12;

type Source = "words" | "claude" | "none";

/** The graph, opened on first use: on the app's pages it is open already; elsewhere (the start page, the
 *  scorecard) Pip opens it only when Claude needs a lookup, so explaining a word never downloads it. */
const host: AgentHost = {
  routes: (asOf) => engine.start().then(() => engine.routes(asOf)),
  seen: (place) => engine.start().then(() => engine.seen(place)),
  query: (name, params) => engine.start().then(() => engine.query(name, params)),
  cypher: (text, params) => engine.start().then(() => engine.cypher(text, params)),
};
const trailSink: typeof engine.trail = (op) => engine.start().then(() => engine.trail(op));

interface Explained {
  id: number;
  question: string;
  source: Source | null;
  items: TraceItem[];
  offers: Offer[];
  answer: string | null;
  error: string | null;
  ms: number | null;
  started: number;
  /** the components Claude asked for (agent/a2ui.ts), drawn under its words */
  ui?: unknown;
}


function ownKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORE)?.trim() ?? "";
  } catch {
    return "";
  }
}

/** The page's name, as the tab shows it, for Claude to know where the visitor is. */
const pageName = () => document.title.split(/\s[·|–-]\s/)[0] || "STOWAWAY";

function faceOf(t: Explained | undefined, busy: boolean): PipMood {
  if (busy) return t?.items.length ? "searching" : "thinking";
  if (t?.error) return "concerned";
  return t?.answer ? "happy" : "curious";
}

/** The graph is still opening (a first visit): the same gliding bar as the sidebar's, with what it is doing. */
function GraphWait() {
  const { stage } = useEngineStatus();
  return (
    <div role="status" className="explain-wait">
      <Text type="supporting" color="secondary">Getting the records ready in your browser first. This happens on your first visit only.</Text>
      <Bar value={stage.pct > 0 ? Math.round(stage.pct * 100) : null} label={stage.label} />
    </div>
  );
}

function Reply({ t, graph }: { t: Explained; graph: boolean }) {
  const running = t.answer === null && !t.error;
  const waiting = running && !graph && t.items.some((i) => i.type === "step" && i.step.status === "running");
  return (
    <VStack gap={3}>
      <Trace items={t.items} running={running} ms={t.ms} since={t.started} />
      {waiting && <GraphWait />}
      {t.error ? (
        <Banner status="warning" title="No answer this time" description={t.error} />
      ) : running ? (
        t.items.length === 0 && (
          <div role="status">
            <HStack gap={2} vAlign="center"><Spinner size="sm" aria-label="Working" /><span className="shimmer"><Text type="supporting" color="secondary">Thinking about how to say it…</Text></span></HStack>
          </div>
        )
      ) : (
        <div className="ask-answer" aria-live="polite">
          <VStack gap={2}>
            <Markdown text={t.answer ?? ""} />
            {t.source === "claude" && <AnswerVisuals items={t.items} ui={t.ui} answered />}
            {t.offers.length > 0 && <HStack gap={2} wrap="wrap">{t.offers.map((o, i) => <OfferCard key={i} offer={o} />)}</HStack>}
            <div className="ask-by">
              <Text type="supporting" color="secondary">
                {t.source === "words" ? <>From the words STOWAWAY uses. <A href="/docs/words">All of them</A></>
                  : t.source === "claude" ? "Explained by Claude. Any number above came from the lookups listed."
                  : <>Or ask the agent on the <A href={`/ask?q=${encodeURIComponent(t.question)}`}>Ask page</A>, or read <A href="/docs/words">the words we use</A>.</>}
              </Text>
            </div>
          </VStack>
        </div>
      )}
    </VStack>
  );
}

export function ExplainDrawer() {
  const { open, ask } = usePip();
  const { pathname } = useLocation();
  const graph = useSyncExternalStore(engine.subscribe, () => !!engine.info, () => false);
  const [turns, setTurns] = useState<Explained[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [site, setSite] = useState<{ available: boolean; models: string[] } | null>(null);
  const history = useRef<Message[]>([]);
  const recorder = useRef<TrailRecorder | null>(null);
  const abort = useRef<AbortController | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<ChatComposerInputHandle>(null);

  // whether the site's key is there is asked once, the first time the drawer opens; the box gets the focus
  useEffect(() => {
    if (!open) return;
    if (!site) void siteClaude().then(setSite);
    const t = setTimeout(() => input.current?.focus(), 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const update = (id: number, f: (t: Explained) => Explained) => setTurns((ts) => ts.map((t) => (t.id === id ? f(t) : t)));

  async function explain(raw: string) {
    const q = raw.trim();
    if (!q || busy) return;
    const id = Date.now();
    const t0 = performance.now();
    setText("");
    setTurns((ts) => [...ts, { id, question: q, source: null, items: [], offers: [], answer: null, error: null, ms: null, started: t0 }]);
    const word = wordFor(q);
    if (word) {
      update(id, (t) => ({ ...t, source: "words", answer: `**${WORDS[word].word[0].toUpperCase()}${WORDS[word].word.slice(1)}**: ${WORDS[word].text}`, ms: performance.now() - t0 }));
      pip.mood("happy");
      return;
    }
    // an everyday word ("the") has nothing to explain: no call to Claude
    const plain = plainWord(q);
    if (plain) {
      update(id, (t) => ({ ...t, source: "words", answer: plainAnswer(plain), ms: performance.now() - t0 }));
      pip.mood("happy");
      return;
    }
    const s = site ?? (await siteClaude());
    if (!site) setSite(s);
    const key = ownKey();
    const auth: Auth | null = s.available ? { kind: "site" } : /^sk-ant-/.test(key) ? { kind: "own", key } : null;
    if (!auth) {
      update(id, (t) => ({ ...t, source: "none", answer: "That isn't one of the words in my list, and Claude isn't set up on this site, so I can't explain it here.", ms: performance.now() - t0 }));
      return;
    }
    const allowed = s.available ? s.models : MODELS.map((m) => m.id);
    const model = allowed.includes(PREFER) ? PREFER : allowed[0];
    setBusy(true);
    pip.working(true);
    pip.mood("thinking");
    const trail = (recorder.current ??= new TrailRecorder(trailSink, sessionId(), "site"));
    trail.begin(q, "claude", model);
    const emit = (e: AgentEvent) => {
      if (e.type === "step" && e.step.status === "running") pip.mood("searching");
      // Claude's components come in a fenced block at the end of its answer: drawn, never shown as text
      const shown = e.type === "answer" ? extract(e.text) : { text: "", raw: null };
      update(id, (t) =>
        e.type === "step"
          ? { ...t, items: t.items.some((i) => i.type === "step" && i.step.id === e.step.id) ? t.items.map((i) => (i.type === "step" && i.step.id === e.step.id ? { type: "step", step: e.step } : i)) : [...t.items, { type: "step", step: e.step }] }
          : e.type === "note" ? { ...t, items: [...t.items, { type: "note", text: e.text }] }
          : e.type === "ui" ? { ...t, ui: e.message }
          : { ...t, source: "claude", answer: shown.text, ui: shown.raw !== null ? parse(shown.raw) : t.ui, ms: performance.now() - t0 },
      );
      if (e.type === "answer") void trail.answer(shown.text, performance.now() - t0);
    };
    const ctx: ToolContext = { host, shortlist: localShortlist, baseUrl: "", offer: (o) => update(id, (t) => ({ ...t, offers: [...t.offers, o] })), trail };
    try {
      abort.current = new AbortController();
      const next = await runClaude({ auth, model, history: history.current, question: explainPrompt(q, pageName()), ctx, emit, signal: abort.current.signal });
      history.current = next.slice(-KEEP);
      // a trimmed history must start with the person's own words, not a tool result
      while (history.current.length && (history.current[0].role !== "user" || typeof history.current[0].content !== "string")) history.current.shift();
      pip.mood("happy");
    } catch (e) {
      const err = e as Error;
      if (err instanceof ClaudeError && err.siteDown) setSite({ available: false, models: [] });
      update(id, (t) => ({ ...t, source: "claude", error: err.name === "AbortError" ? "Stopped." : err.message }));
      pip.mood("concerned");
    } finally {
      setBusy(false);
      pip.working(false);
      abort.current = null;
    }
  }

  const startOver = () => {
    abort.current?.abort();
    setTurns([]);
    history.current = [];
    recorder.current = null;
  };

  // a question queued by the companion (a selected word, a suggestion) is answered as soon as the drawer opens
  useEffect(() => {
    if (open && ask) {
      pip.took();
      void explain(ask);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ask]);

  useEffect(() => {
    if (turns.length) bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length, busy]);

  const last = turns.at(-1);
  const claudeOn = !!site?.available || /^sk-ant-/.test(ownKey());
  const here = lineFor(GREETINGS, pathname);
  const fresh = (lineFor(SUGGESTIONS, pathname) ?? ["What is a route?", "What is a watch list?", "What does the score mean?"]).filter((s) => !turns.some((t) => t.question === s));

  return (
    <Drawer
      isOpen={open}
      onOpenChange={(o) => (o ? pip.open() : pip.close())}
      side="end"
      width={420}
      label="Ask Pip"
      hasScrim={false}
      padding={0}
      experimental={{ isFullWidthOnMobile: true }}
    >
      <div className="explain">
        <div className="explain-head">
          <DrawerHeader
            title="Ask Pip"
            subtitle="Plain answers, every lookup shown"
            startContent={<Pip mood={faceOf(last, busy)} size={40} className={busy ? "pip-alive pip-busy" : "pip-alive"} />}
            onOpenChange={(o) => !o && pip.close()}
            endContent={turns.length > 0 ? <Button size="sm" variant="ghost" label="Start over" onClick={startOver} /> : undefined}
          />
        </div>
        <div className="explain-body">
          <VStack gap={4}>
            <ChatMessage sender="assistant" name="Pip">
              <VStack gap={2}>
                {here && <Text type="body">{here}</Text>}
                <Text type="body" color={here ? "secondary" : "primary"}>Select any word on a page and press <b>Ask Pip</b> (with the keyboard: select the words, then press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd>), or type it below. I explain the words STOWAWAY uses straight away{claudeOn ? "; for anything else I ask Claude, and show every lookup." : "."}</Text>
                {fresh.length > 0 && (
                  <HStack gap={2} wrap="wrap">
                    {fresh.slice(0, 3).map((s) => <Button key={s} size="sm" variant="secondary" label={s} isDisabled={busy} onClick={() => void explain(s)} />)}
                  </HStack>
                )}
              </VStack>
            </ChatMessage>
            {turns.length > 0 && (
              <ChatMessageList gap={4} align="top" isStreaming={busy}>
                {turns.map((t) => (
                  <VStack key={t.id} gap={3}>
                    <ChatMessage sender="user"><ChatMessageBubble><span className="visually-hidden">You asked: </span>{t.question}</ChatMessageBubble></ChatMessage>
                    <ChatMessage sender="assistant" name="Pip"><Reply t={t} graph={graph} /></ChatMessage>
                  </VStack>
                ))}
              </ChatMessageList>
            )}
            <div ref={bottom} />
          </VStack>
        </div>
        <div className="explain-compose">
          <ChatComposer
            value={text}
            onChange={setText}
            onSubmit={(v) => void explain(v)}
            onStop={() => abort.current?.abort()}
            isStopShown={busy}
            isDisabled={busy}
            density="compact"
            placeholder="What does … mean?"
            input={<ChatComposerInput label="Ask Pip what something means" value={text} onChange={setText} onSubmit={(v) => void explain(v)} isDisabled={busy} placeholder="What does … mean?" handleRef={input} />}
          />
        </div>
      </div>
    </Drawer>
  );
}
