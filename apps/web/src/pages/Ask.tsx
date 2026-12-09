// Ask STOWAWAY: a conversation with the agent, laid out as shadcn's AI Elements lay out an agent chat (an empty
// state with suggestions, Message turns with a Trace of each lookup, a Prompt Input with a model selector and
// dictation, suggestions for what to ask next), built from Astryx parts. Pip is the agent's face: it shows what
// was asked and names each lookup while it runs (ui/pip/voice.ts).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { ChatComposer, ChatComposerInput, ChatDictationButton, ChatMessageList, useChatDictation } from "@astryxdesign/core/Chat";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { List, ListItem } from "@astryxdesign/core/List";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { engine, useEngine } from "../engine/client";
import { ClaudeError, MODELS, runClaude, siteClaude, type Auth, type Message } from "../agent/claude";
import { runPlanner } from "../agent/planner";
import { localShortlist } from "../agent/shortlist";
import type { AgentEvent } from "../agent/steps";
import type { ToolContext } from "../agent/tools";
import { sessionId, TrailRecorder } from "../agent/trail";
import { download, shortlistCsv } from "../lib/csv";
import { usePlaces } from "../lib/data";
import { the } from "../lib/names";
import { useHome } from "../lib/place";
import { TurnView, type Mode, type Turn } from "../ui/agent/Turn";
import { AppPage } from "../ui/app/AppPage";
import { A } from "../ui/kit";
import { Guide } from "../ui/pip/Guide";
import { Pip } from "../ui/pip/Pip";
import { pip } from "../ui/pip/voice";
import { TrailSummary } from "../ui/Trail";
import "../styles/ask.css";

const examplesFor = (place: string, claude: boolean) => [
  `What should ${place} watch for next?`,
  "Why is the Asian tiger mosquito on Spain's list in 2000?",
  "Was the insect list for Spain in 2000 right?",
  claude ? "If the brown marmorated stink bug turns up in Belgium, how worried should France be?" : "Where will the brown marmorated stink bug turn up next?",
  claude ? `Add the top three for ${place} to my shortlist and give me a CSV.` : `Which plants could reach ${place}?`,
];

const KEY_STORE = "stowaway.anthropic-key";
const PLANNER = "planner";

function readKey(): string {
  try {
    return sessionStorage.getItem(KEY_STORE) ?? "";
  } catch {
    return "";
  }
}

const clip = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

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
  // who answers: the built-in planner, or a Claude model
  const [answerer, setAnswerer] = useState<string>(PLANNER);
  const chosen = useRef(false);
  const [site, setSite] = useState<{ available: boolean; models: string[] } | null>(null);
  // the availability check has answered, or waited long enough: a ?q= question is asked once it has
  const [siteChecked, setSiteChecked] = useState(false);
  const [ownKey, setOwnKey] = useState(false);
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
  const dictation = useChatDictation({ onTranscript: (t, final) => final && setQuestion((q) => (q.trim() ? `${q.trim()} ${t}` : t)) });

  const mode: Mode = answerer === PLANNER ? "planner" : "claude";
  const siteOn = !!site?.available && !ownKey;
  const keyOk = /^sk-ant-/.test(key.trim());
  const claudeReady = siteOn || keyOk;
  const models = siteOn ? MODELS.filter((m) => site!.models.includes(m.id)) : MODELS;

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

  const update = (id: number, f: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === id ? f(t) : t)));

  async function ask(text: string, how: Mode = mode) {
    const q = text.trim();
    if (!q || busy || !places || !info) return;
    if (how === "claude" && !claudeReady) return;
    const auth: Auth = siteOn ? { kind: "site" } : { kind: "own", key: key.trim() };
    const model = answerer === PLANNER ? MODELS[0].id : answerer;
    const id = Date.now();
    const t0 = performance.now();
    setTurns((ts) => [...ts, { id, question: q, mode: how, model: how === "claude" ? model : undefined, site: how === "claude" && siteOn, items: [], offers: [], answer: null, error: null, ms: null, started: t0 }]);
    setQuestion("");
    setBusy(true);
    pip.working(true);
    pip.say(`You asked: "${clip(q)}". Let me look that up.`, "curious", 0);
    const trail = (recorder.current ??= new TrailRecorder(engine.trail, sessionId(), "site"));
    const turnNo = trail.begin(q, how, how === "claude" ? model : null);
    const emit = (e: AgentEvent) => {
      if (e.type === "step" && e.step.status === "running") pip.say(`${e.step.title}…`, "searching", 0);
      update(id, (t) =>
        e.type === "step"
          ? { ...t, items: t.items.some((i) => i.type === "step" && i.step.id === e.step.id) ? t.items.map((i) => (i.type === "step" && i.step.id === e.step.id ? { type: "step", step: e.step } : i)) : [...t.items, { type: "step", step: e.step }] }
          : e.type === "note" ? { ...t, items: [...t.items, { type: "note", text: e.text }] }
          : { ...t, answer: e.text, ms: performance.now() - t0 },
      );
      if (e.type === "answer") {
        pip.say("Done. The answer is in the chat, with every lookup I made.", "happy", 6000);
        // the answer is kept with a link to each lookup it was written from; then it can be read back
        void trail.answer(e.text, performance.now() - t0).then((ok) => ok && update(id, (t) => ({ ...t, kept: { session: trail.session, turn: turnNo } })));
      }
    };
    const ctx: ToolContext = { host: engine, shortlist: localShortlist, baseUrl: "", offer: (o) => update(id, (t) => ({ ...t, offers: [...t.offers, o] })), trail };
    try {
      if (how === "claude") {
        abort.current = new AbortController();
        const next = await runClaude({ auth, model, history, question: q, ctx, emit, signal: abort.current.signal });
        setHistory(next);
      } else {
        await runPlanner(q, places, ctx, emit);
      }
    } catch (e) {
      const err = e as Error;
      // the site's key failed: the built-in planner answers from now on, unless the visitor adds their own key
      const down = err instanceof ClaudeError && err.siteDown;
      if (down) {
        setSite({ available: false, models: [] });
        setAnswerer(PLANNER);
      }
      update(id, (t) => ({ ...t, error: err.name === "AbortError" ? "Stopped." : down ? `${err.message} The built-in planner answers for now: press Ask again.` : err.message }));
      pip.say(err.name === "AbortError" ? "Stopped. Ask me something else?" : "That didn't work this time. The reason is in the chat.", "concerned", 8000);
    } finally {
      setBusy(false);
      pip.working(false);
      abort.current = null;
    }
  }

  // a link can carry a question (?q=): answer it once the graph is ready and the site's Claude check is in,
  // with Claude when it is available (the selector already says so), otherwise the built-in planner
  useEffect(() => {
    const q = sp.get("q");
    if (q && info && places && siteChecked && !asked.current) {
      asked.current = true;
      void ask(q, mode === "claude" && claudeReady ? "claude" : "planner");
      const next = new URLSearchParams(sp);
      next.delete("q");
      setSp(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [info, places, siteChecked]);

  // follow a new answer down; on arrival, with nothing asked yet, stay at the top so the page's title shows
  useEffect(() => {
    if (turns.length) bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [turns.length]);

  const place = the(home.place?.name ?? "India");
  const examples = examplesFor(place, mode === "claude");
  const askedAlready = new Set(turns.map((t) => t.question));
  const last = turns.at(-1);
  const next = [...(mode === "claude" && turns.length ? ["What have I asked so far, and what did you look up?"] : []), ...examples].filter((e) => !askedAlready.has(e)).slice(0, 3);
  const pick = (e: string) => void ask(e, mode === "claude" && !claudeReady ? "planner" : mode);
  const choose = (v: string | null) => {
    if (!v) return;
    chosen.current = true;
    setAnswerer(v);
  };

  const side = (
    <VStack gap={6}>
      <VStack gap={3}>
        <Heading level={4} accessibilityLevel={2}>Who answers</Heading>
        {mode === "planner" ? (
          <Text type="supporting" color="secondary">The built-in planner: a fixed plan reads your question for a place, a species, a year and a group, calls the same tools Claude would, and writes the answer from their rows. No model, no key. For anything else, pick Claude under the question box.</Text>
        ) : (
          <VStack gap={3}>
            {site?.available && <Switch label="Use my own Anthropic key" value={ownKey} onChange={setOwnKey} size="sm" />}
            {siteOn ? (
              <Text type="supporting" color="secondary">Claude runs on the site's Anthropic key: nothing to set up. Your question and the compact results of the tools it calls go to Anthropic through the site's server route, which logs nothing. Questions and Claude's answers are cached for 7 days, so a repeat is answered at once. The graph and every tool stay in this tab.</Text>
            ) : (
              <>
                <TextInput label="Anthropic API key" type="password" value={key} onChange={(v) => setKey(v)} placeholder="sk-ant-…" autoComplete="off" hasSpellCheck={false} width="100%" status={key && !keyOk ? { type: "error", message: "Anthropic keys start with sk-ant-" } : undefined} />
                <Switch label="Keep it until this tab closes" value={remember} onChange={setRemember} size="sm" />
                <Text type="supporting" color="secondary">Provider: Anthropic. Your key goes from this tab straight to api.anthropic.com and nowhere else, not even to this site. Claude sees only the compact results of the tools it calls. Usage is billed to your Anthropic account.</Text>
              </>
            )}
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

  const off = !info || !places || busy || (mode === "claude" && !claudeReady);
  const hint = !info ? `Loading the graph: ${stage.label}` : mode === "claude" && !claudeReady ? "Add your Anthropic API key in the side panel to ask Claude, or pick the built-in planner." : "Enter to ask, Shift+Enter for a new line.";
  const answererLabel = mode === "planner" ? "Built-in planner" : models.find((m) => m.id === answerer)?.label ?? "Claude";

  return (
    <AppPage
      title="Ask STOWAWAY"
      description="Ask in your own words. The agent looks the answer up in the records in this tab and shows every lookup, so you can check it. It can also act for you: run a what-if, prepare a CSV, open the right list, or keep a shortlist."
      panel={{ label: "Who answers, and your shortlist", content: side, isOpen: false, onClose: () => {}, inlineOnNarrow: true }}
    >
      <VStack gap={6} padding={4}>
        <Guide id="ask" mood="thinking" title="What the agent knows, and what it doesn't">
          <Text type="body">It answers only from STOWAWAY's records: which species were first recorded where, and when, and the routes learned from them. It can be wrong, so every number in an answer comes from a lookup listed above it. It can't tell you how harmful a species is, or what to spray; your plant-protection office can.</Text>
        </Guide>
        {turns.length === 0 && (
          <div className="ask-empty">
            <VStack gap={4} hAlign="center">
              <Pip mood="curious" size={88} follow className="pip-alive" />
              <VStack gap={1} hAlign="center">
                <Heading level={2}>What should we look up?</Heading>
                <Text type="body" color="secondary">Ask about any place, species or year. {mode === "claude" ? `${answererLabel} answers, and` : "The built-in planner answers, and"} every lookup is shown as it runs.</Text>
              </VStack>
            </VStack>
            <Grid columns={{ minWidth: 260, max: 2, repeat: "fit" }} gap={2}>
              {examples.map((e) => (
                <ClickableCard key={e} label={e} isDisabled={!info || !places || busy} onClick={() => pick(e)}>
                  <Text type="body">{e}</Text>
                </ClickableCard>
              ))}
            </Grid>
          </div>
        )}
        {turns.length > 0 && (
          <ChatMessageList gap={6} align="top" isStreaming={busy}>
            {turns.map((t) => <TurnView key={t.id} turn={t} latest={t === last} onAgain={busy ? undefined : (x) => void ask(x.question, x.mode === "claude" && claudeReady ? "claude" : "planner")} />)}
          </ChatMessageList>
        )}
        {last && !busy && last.answer !== null && next.length > 0 && (
          <section className="ask-next" aria-label="Ask next">
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Text type="supporting" color="secondary">Ask next</Text>
              {next.map((e) => <Button key={e} size="sm" variant="secondary" label={e} onClick={() => pick(e)} />)}
            </HStack>
          </section>
        )}
        <div ref={bottom} />
        <div className="ask-compose">
          <VStack gap={2}>
            <ChatComposer
              value={question}
              onChange={setQuestion}
              onSubmit={(v) => void ask(v)}
              onStop={() => abort.current?.abort()}
              isStopShown={busy && mode === "claude"}
              isDisabled={off}
              placeholder="Ask about a place, a species or a year"
              input={<ChatComposerInput label="Your question" value={question} onChange={setQuestion} onSubmit={(v) => void ask(v)} isDisabled={off} placeholder="Ask about a place, a species or a year" />}
              footerActions={
                <HStack gap={1} vAlign="center">
                  <Selector
                    label="Who answers"
                    isLabelHidden
                    size="sm"
                    variant="ghost"
                    value={mode === "planner" ? PLANNER : answerer}
                    onChange={choose}
                    options={[{ value: PLANNER, label: "Built-in planner", description: "no key, no model" }, ...models.map((m) => ({ value: m.id, label: m.label, description: siteOn ? `${m.note}, on the site's key` : m.note }))]}
                  />
                  {turns.length > 0 && !busy && <Button size="sm" variant="ghost" label="Start over" onClick={() => { setTurns([]); setHistory([]); recorder.current = null; pip.hush(); }} />}
                </HStack>
              }
              sendActions={<ChatDictationButton dictation={dictation} size="sm" label="Ask by voice" />}
            />
            <div role="status"><Text type="supporting" color="secondary">{hint}</Text></div>
          </VStack>
        </div>
        <div className="ask-scope"><Text type="supporting" color="secondary">Answers come only from STOWAWAY's records and can be wrong. Check the lookups listed with each answer; for harm or control of a species, ask your plant-protection office.</Text></div>
      </VStack>
    </AppPage>
  );
}
