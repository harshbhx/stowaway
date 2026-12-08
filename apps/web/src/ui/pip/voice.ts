// What Pip is saying and doing, shared by every page: the companion in the corner (Companion.tsx) shows it,
// and pages tell it what is happening. Pip echoes what the visitor asked and names each real lookup while
// the agent works; numbers and answers stay in the page's own text (DESIGN.md, section 6a).
import { useSyncExternalStore } from "react";
import type { PipMood } from "./pipSvg";

export interface PipLine {
  id: number;
  text: string;
  mood: PipMood;
}

export interface PipState {
  line: PipLine | null;
  /** the face when Pip has nothing to say */
  mood: PipMood;
  /** the explain drawer */
  open: boolean;
  /** a question to answer as soon as the drawer opens */
  ask: string | null;
  /** the agent is working: looking things up, or waiting for Claude */
  busy: boolean;
}

let state: PipState = { line: null, mood: "idle", open: false, ask: null, busy: false };
const subs = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let n = 0;

function set(next: Partial<PipState>) {
  state = { ...state, ...next };
  subs.forEach((f) => f());
}

export const pip = {
  get: () => state,
  subscribe(f: () => void) {
    subs.add(f);
    return () => subs.delete(f);
  },
  /** Say a line for `ms` milliseconds (0 keeps it until the next line). */
  say(text: string, mood: PipMood = "curious", ms = 7000) {
    clearTimeout(timer);
    set({ line: { id: ++n, text, mood } });
    if (ms > 0) timer = setTimeout(() => set({ line: null }), ms);
  },
  hush() {
    clearTimeout(timer);
    set({ line: null });
  },
  mood(mood: PipMood) {
    set({ mood });
  },
  working(busy: boolean) {
    set({ busy });
  },
  /** Open the drawer, and ask `question` there if given. */
  explain(question?: string) {
    clearTimeout(timer);
    set({ open: true, ask: question?.trim() || null, line: null });
  },
  open() {
    set({ open: true, line: null });
  },
  close() {
    set({ open: false, ask: null });
  },
  /** the drawer has taken the queued question */
  took() {
    set({ ask: null });
  },
};

export function usePip(): PipState {
  return useSyncExternalStore(pip.subscribe, pip.get, pip.get);
}

/** What Pip says the first time a page opens in a visit: what the page is for, and that Pip can explain.
 *  The start page has none: its own Pip, beside the globe, says hello there. */
export const GREETINGS: [string, string][] = [
  ["/judges", "Everything a judge needs is on this page. Ask me about any word."],
  ["/dashboard", "Your place at a glance. Select any word you don't know and I'll explain it."],
  ["/map", "These are the routes species took into your place before. Ask me what a route is."],
  ["/watch", "A watch list: what could turn up next, strongest first. Point at a name to see why."],
  ["/species", "Look up any species and see where it could go next."],
  ["/ask", "Ask me anything about the records. I'll show every lookup I make."],
  ["/shortlist", "The species you're keeping an eye on. You can print them for your team."],
  ["/trail", "Everything I looked up for you, kept in the graph so you can check it."],
  ["/scorecard", "How the lists did against what really arrived. Misses are shown too."],
  ["/engine", "The engine room: the graph, every query, and a console to try your own."],
];

/** A second line, if the visitor stays a while without asking: one per page, once. */
export const TIPS: [string, string][] = [
  ["/dashboard", "Tip: select a word like \"route\" or \"score\" and press Ask Pip."],
  ["/map", "Tip: pick a country on the map to read its route in plain sentences."],
  ["/watch", "Tip: press Reveal on a past year to see what really arrived."],
  ["/species", "Tip: try the Asian tiger mosquito, then press Reveal."],
  ["/ask", "Tip: ask me what you looked up earlier. I keep a trail."],
];

/** What Ask Pip offers to explain on each page: the words that page leans on. */
export const SUGGESTIONS: [string, string[]][] = [
  ["/dashboard", ["What is a watch list?", "What does the score mean?", "What is a sealed forecast?"]],
  ["/map", ["What is a route?", "What does \"moved\" mean?", "What is a source?"]],
  ["/watch", ["What does the score mean?", "What is a watch list?", "What is a first record?"]],
  ["/species", ["What is a foreign species?", "What makes a species invasive?", "What is a stepping stone?"]],
  ["/ask", ["What is a route?", "What is the graph?", "What is Relate?"]],
  ["/", ["What is a foreign species?", "What is a watch list?", "What is a route?"]],
  ["/judges", ["What is Relate?", "What is a backtest?", "What is a sealed forecast?"]],
  ["/scorecard", ["What is a backtest?", "What is a sealed forecast?", "What does the score mean?"]],
  ["/engine", ["What is the graph?", "What is Relate?", "What is GBIF?"]],
  ["/trail", ["What is the graph?", "What is a route?", "What is a watch list?"]],
];

export const lineFor = <T,>(table: [string, T][], path: string): T | null => table.find(([p]) => path === p || path.startsWith(`${p}/`))?.[1] ?? null;
