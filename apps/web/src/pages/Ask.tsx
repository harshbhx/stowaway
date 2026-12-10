// Ask STOWAWAY: a conversation with the agent, laid out as an AI app lays one out (AI Elements' Conversation, Message,
// Chain of Thought, Tool, Suggestion and Prompt Input), built from Astryx parts. One column: an empty state with three
// questions that each show what they will draw; then turns, each streaming its lookups as cards with their Cypher,
// drawing what they found as it arrives, and ending with the answer and what to ask next; the question box docked at
// the foot, with who answers, the visitor's place and stop. The conversation is kept for the session (ui/agent/session.ts).
// Pip is the agent's face: it shows what was asked and names each lookup while it runs (ui/pip/voice.ts).
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import type { ChatComposerInputHandle } from "@astryxdesign/core/Chat";
import { ChatMessageList } from "@astryxdesign/core/Chat";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { engine, useEngine } from "../engine/client";
import { extract, parse } from "../agent/a2ui";
import { isReopen } from "../ui/app/Progress";
import { ClaudeError, MODELS, runClaude, siteClaude, type Auth, type Message } from "../agent/claude";
import { runPlanner } from "../agent/planner";
import { localShortlist } from "../agent/shortlist";
import type { AgentEvent } from "../agent/steps";
import type { ToolContext } from "../agent/tools";
import { sessionId, TrailRecorder } from "../agent/trail";
import { usePlaces } from "../lib/data";
import { useHome } from "../lib/place";
import { Composer, PLANNER } from "../ui/agent/Composer";
import { EmptyState } from "../ui/agent/EmptyState";
import { loadSession, saveSession } from "../ui/agent/session";
import { examplesFor, followUps, moreFor, placeFor, withPlace } from "../ui/agent/suggest";
import { glideTo } from "../ui/agent/scroll";
import { TurnView, type Mode, type Turn } from "../ui/agent/Turn";
import { AppPage } from "../ui/app/AppPage";
import { Trail } from "../ui/icons";
import { Guide } from "../ui/pip/Guide";
import { pip } from "../ui/pip/voice";
import "../styles/ask.css";

const KEY_STORE = "stowaway.anthropic-key";

function readKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORE) ?? "";
  } catch {
    return "";
  }
}

const clip = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const editable = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function Ask() {
  const { info, stage } = useEngine();
  const places = usePlaces();
  const home = useHome();
  const [sp, setSp] = useSearchParams();
  const saved = useMemo(loadSession, []);
  const [question, setQuestion] = useState("");
  const [nudge, setNudge] = useState(false);
  // who answers: the built-in planner, or a Claude model
  const [answerer, setAnswerer] = useState<string>(PLANNER);
  const chosen = useRef(false);
  const [site, setSite] = useState<{ available: boolean; models: string[] } | null>(null);
  // the availability check has answered, or waited long enough: a ?q= question is asked once it has
  const [siteChecked, setSiteChecked] = useState(false);
  const [ownKey, setOwnKey] = useState(false);
  const [key, setKey] = useState(readKey);
  const [remember, setRemember] = useState(() => readKey() !== "");
  const [turns, setTurns] = useState<Turn[]>(saved.turns);
  const [history, setHistory] = useState<Message[]>(saved.history);
  const [busy, setBusy] = useState(false);
  // the place added to a question that names none: one from the address (the start page sends it), else the visitor's
  const [ctxId] = useState<number | null>(() => Number(sp.get("place")) || null);
  const [placeOn, setPlaceOn] = useState(true);
  const abort = useRef<AbortController | null>(null);
  const asked = useRef(false);
  // one session of the trail per conversation: "Start over" begins a new one
  const recorder = useRef<TrailRecorder | null>(null);
  const input = useRef<ChatComposerInputHandle>(null);
  const column = useRef<HTMLDivElement>(null);

  const mode: Mode = answerer === PLANNER ? "planner" : "claude";
  const siteOn = !!site?.available && !ownKey;
  const keyOk = /^sk-ant-/.test(key.trim());
  const claudeReady = siteOn || keyOk;
  const models = siteOn ? MODELS.filter((m) => site!.models.includes(m.id)) : MODELS;
  const ctx = places?.find((p) => p.id === (ctxId ?? home.id)) ?? null;

  // the site's key, if it is set up, makes Claude the default answerer; the visitor's own choice always wins
  useEffect(() => {
    // React batches these updates, so the question below sees the site and the answerer together
    void siteClaude().then((s) => {
      setSite(s);
      if (s.available && !chosen.current) setAnswerer(s.models[0]);
      setSiteChecked(true);
    });
    // a slow check must not hold a linked question for long: the built-in planner answers it, as before
    const t = setTimeout(() => setSiteChecked(true), 3000);
    return () => clearTimeout(t);
  }, []);
  // a model the site's key doesn't cover (Opus) falls back to the first one it does
  useEffect(() => {
    if (mode === "claude" && !models.some((m) => m.id === answerer)) setAnswerer(models[0]?.id ?? PLANNER);
  }, [mode, models, answerer]);

  useEffect(() => {
    try {
      if (remember && key) sessionStorage.setItem(KEY_STORE, key);
      else sessionStorage.removeItem(KEY_STORE);
    } catch {
      // storage refused: the key lasts as long as this page
    }
  }, [remember, key]);

  useEffect(() => saveSession({ turns, history }), [turns, history]);

  const update = (id: number, f: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === id ? f(t) : t)));

  /** Bring a turn's question to the top of the view, so its answer grows into the space under it. The glide gives way
   *  the moment the reader scrolls (ui/agent/scroll.ts); a conversation reopened from the session jumps to its end. */
  const toTurn = (id: number, smooth = true) =>
    requestAnimationFrame(() => {
      const el = column.current?.querySelector(`[data-turn="${id}"]`);
      if (!el) return;
      if (smooth) glideTo(el);
      else el.scrollIntoView({ behavior: "instant", block: "start" });
    });

  async function ask(text: string, how: Mode = mode) {
    const q = text.trim();
    if (!q || busy || !places || !info) return;
    if (how === "claude" && !claudeReady) return;
    const claude = how === "claude";
    const auth: Auth = siteOn ? { kind: "site" } : { kind: "own", key: key.trim() };
    const model = answerer === PLANNER ? MODELS[0].id : answerer;
    const at = placeOn ? placeFor(q, places, ctx, claude) : null;
    const id = Date.now();
    const t0 = performance.now();
    setTurns((ts) => [...ts, { id, question: q, place: at ? { id: at.id, name: at.name } : undefined, mode: how, model: claude ? model : undefined, site: claude && siteOn, items: [], offers: [], answer: null, error: null, ms: null, started: t0, waitFrom: t0 }]);
    setQuestion("");
    setBusy(true);
    toTurn(id);
    pip.working(true);
    pip.say(`You asked: "${clip(q)}". Let me look that up.`, "curious", 0);
    const trail = (recorder.current ??= new TrailRecorder(engine.trail, sessionId(), "site"));
    const turnNo = trail.begin(q, how, claude ? model : null);
    const ctl = (abort.current = new AbortController());
    const emit = (e: AgentEvent) => {
      // a stopped turn takes nothing more: what was still running finishes in the background, unseen
      if (ctl.signal.aborted) return;
      if (e.type === "step" && e.step.status === "running") pip.say(`${e.step.title}…`, "searching", 0);
      const now = performance.now();
      // Claude asks for its components in a fenced block at the end of its answer: drawn from the tools, never shown as text
      const { text: shown, raw } = e.type === "answer" ? extract(e.text) : { text: "", raw: null };
      update(id, (t) =>
        e.type === "step"
          ? { ...t, waitFrom: e.step.status === "running" ? t.waitFrom : now, items: t.items.some((i) => i.type === "step" && i.step.id === e.step.id) ? t.items.map((i) => (i.type === "step" && i.step.id === e.step.id ? { type: "step", step: e.step } : i)) : [...t.items, { type: "step", step: e.step }] }
          : e.type === "note" ? { ...t, waitFrom: now, items: [...t.items, { type: "note", text: extract(e.text).text }] }
          : e.type === "ui" ? { ...t, ui: e.message }
          : { ...t, answer: shown, ui: raw !== null ? parse(raw) : t.ui, ms: now - t0 },
      );
      if (e.type === "answer") {
        pip.say("Done. The answer is in the chat, with every lookup I made.", "happy", 6000);
        // the answer is kept with a link to each lookup it was written from; then it can be read back
        void trail.answer(shown, now - t0).then((ok) => ok && update(id, (t) => ({ ...t, kept: { session: trail.session, turn: turnNo } })));
      }
    };
    const ctx2: ToolContext = { host: engine, shortlist: localShortlist, baseUrl: "", offer: (o) => !ctl.signal.aborted && update(id, (t) => ({ ...t, offers: [...t.offers, o] })), trail };
    const stopped = new Promise<never>((_, reject) => ctl.signal.addEventListener("abort", () => reject(new DOMException("Stopped", "AbortError"))));
    // only the planner path races it; on the Claude path nothing awaits it, and a rejection nobody handles reaches the console
    stopped.catch(() => {});
    try {
      if (claude) {
        const next = await runClaude({ auth, model, history, question: withPlace(q, at, true), ctx: ctx2, emit, signal: ctl.signal });
        setHistory(next);
      } else {
        await Promise.race([runPlanner(withPlace(q, at, false), places, ctx2, emit), stopped]);
      }
    } catch (e) {
      const err = e as Error;
      // the site's key failed: the built-in planner answers from now on, unless the visitor adds their own key
      const down = err instanceof ClaudeError && err.siteDown;
      if (down) {
        setSite({ available: false, models: [] });
        setAnswerer(PLANNER);
      }
      const halt = err.name === "AbortError";
      update(id, (t) => ({
        ...t,
        items: halt ? t.items.map((i) => (i.type === "step" && i.step.status === "running" ? { ...i, step: { ...i.step, status: "error", error: "stopped" } } : i)) : t.items,
        error: halt ? "Stopped. Ask again for a full answer." : down ? `${err.message} The built-in planner answers for now: press Ask again.` : err.message,
      }));
      pip.say(halt ? "Stopped. Ask me something else?" : "That didn't work this time. The reason is in the chat.", "concerned", 8000);
    } finally {
      setBusy(false);
      pip.working(false);
      abort.current = null;
    }
  }

  // A link can carry a question (?q=), and the start page sends one with the visitor's place (&place=). It is asked once
  // the graph is ready and the site's Claude check is in (or has taken three seconds), with Claude when it is available
  // (the selector already says so), otherwise the built-in planner: the same fix as #70, kept through this page's rewrite.
  useEffect(() => {
    const q = sp.get("q");
    if (!q || asked.current || !info || !places || !siteChecked) return;
    asked.current = true;
    void ask(q, mode === "claude" && claudeReady ? "claude" : "planner");
    const next = new URLSearchParams(sp);
    next.delete("q");
    setSp(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, places, siteChecked]);

  // a conversation kept from earlier in the session opens at its newest turn
  useEffect(() => {
    if (saved.turns.length && !sp.get("q")) toTurn(saved.turns[saved.turns.length - 1].id, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keys: "/" goes to the question box, Escape stops an answer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !editable(e.target)) {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === "Escape" && busy && !e.defaultPrevented) {
        abort.current?.abort();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy]);

  const claudeNow = mode === "claude";
  const place = ctx?.name ?? home.place?.name ?? "India";
  const examples = examplesFor(place, claudeNow);
  const askedAlready = new Set(turns.map((t) => t.question));
  const more = moreFor(place, claudeNow).filter((q) => !askedAlready.has(q) && !examples.some((e) => e.q === q));
  const last = turns.at(-1);
  const placeName = (id: number) => places?.find((p) => p.id === id)?.name;
  const next = last && last.answer !== null && !busy ? followUps(last.items, last.question, last.mode === "claude" && claudeReady, placeName, askedAlready) : [];
  const pick = (e: string) => void ask(e, claudeNow && !claudeReady ? "planner" : mode);
  const choose = (v: string | null) => {
    if (!v) return;
    chosen.current = true;
    setAnswerer(v);
  };
  const startOver = () => {
    setTurns([]);
    setHistory([]);
    recorder.current = null;
    pip.hush();
    input.current?.focus();
  };

  const off = !info || !places || busy || (claudeNow && !claudeReady);
  const status = !info ? (isReopen(stage) ? "Opening the graph your browser keeps." : `Loading the graph: ${stage.label}`) : busy ? "Answering. Press Escape or Stop to stop." : claudeNow && !claudeReady ? "Add your Anthropic API key above to ask Claude, or pick the built-in planner." : "";
  const answererLabel = claudeNow ? models.find((m) => m.id === answerer)?.label ?? "Claude" : "The built-in planner";

  return (
    <AppPage
      title="Ask STOWAWAY"
      description="Ask in your own words. The agent looks it up in the graph in this tab, shows each lookup with its Cypher, and draws what it found."
      actions={
        <>
          {/* there while an answer is written, so the header never changes width (and its line never re-wraps) */}
          {turns.length > 0 && <Button size="sm" label="Start over" onClick={startOver} isDisabled={busy} tooltip={busy ? "Stop the answer first" : undefined} />}
          <Button size="sm" variant="ghost" label="Agent's trail" href="/trail" icon={<Icon icon={Trail} size="sm" />} />
        </>
      }
    >
      <div className="ask-page" ref={column}>
        <div className="ask-col">
          {turns.length === 0 ? (
            <>
              <EmptyState examples={examples} more={more.slice(0, 4)} records={info?.records ?? null} onAsk={pick} disabled={!info || !places || busy} answerer={answererLabel} />
              <Guide id="ask" mood="thinking" title="What the agent knows, and what it doesn't">
                <Text type="body">It answers only from STOWAWAY's records: which species were first recorded where, and when, and the routes learned from them. It can be wrong, so every number in an answer comes from a lookup shown with it. It can't tell you how harmful a species is, or what to spray; your plant-protection office can.</Text>
              </Guide>
            </>
          ) : (
            <ChatMessageList gap={8} align="top" isStreaming={busy}>
              {turns.map((t) => (
                <div key={t.id} data-turn={t.id} className={t === last ? "ask-turn-wrap is-latest" : "ask-turn-wrap"}>
                  <TurnView turn={t} latest={t === last} next={t === last ? next : undefined} onAsk={pick} onAgain={busy ? undefined : (x) => void ask(x.question, x.mode === "claude" && claudeReady ? "claude" : "planner")} />
                </div>
              ))}
            </ChatMessageList>
          )}
        </div>
        <Composer
          value={question}
          onChange={(v) => { setNudge(false); setQuestion(v); }}
          nudge={nudge}
          onSubmit={(v) => (v.trim() ? void ask(v) : setNudge(true))}
          onStop={() => abort.current?.abort()}
          busy={busy}
          disabled={off}
          inputRef={input}
          answerer={claudeNow ? answerer : PLANNER}
          onAnswerer={choose}
          models={models.map((m) => ({ id: m.id, label: m.label, note: m.note }))}
          siteOn={siteOn}
          siteAvailable={!!site?.available}
          ownKey={ownKey}
          onOwnKey={setOwnKey}
          apiKey={key}
          onApiKey={setKey}
          remember={remember}
          onRemember={setRemember}
          place={ctx?.name ?? null}
          placeOn={placeOn}
          onPlaceOn={setPlaceOn}
          status={status}
        />
      </div>
    </AppPage>
  );
}
