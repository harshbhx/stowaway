// The conversation on Ask, kept for the session: reload the page, or go to a list and come back, and the turns are still
// there with their lookups, visuals and Claude's side of the conversation, so a follow-up still has its context. It
// lives in sessionStorage (this tab only, gone when it closes), never anywhere else. A turn that was still running when
// the page went away is kept as stopped.
import type { Message } from "../../agent/claude";
import type { Turn } from "./Turn";

const KEY = "stowaway.ask.v1";
const MAX_TURNS = 24;

export interface Saved { turns: Turn[]; history: Message[] }

export function loadSession(): Saved {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return { turns: [], history: [] };
    const s = JSON.parse(raw) as Saved;
    if (!Array.isArray(s.turns) || !Array.isArray(s.history)) return { turns: [], history: [] };
    const turns = s.turns.map((t) => ({
      ...t,
      started: undefined,
      waitFrom: undefined,
      // nothing can finish a turn the page left: its running lookups stopped with it
      items: t.items.map((i) => (i.type === "step" && i.step.status === "running" ? { ...i, step: { ...i.step, status: "error" as const, error: "stopped when the page closed" } } : i)),
      error: t.answer === null && !t.error ? "Stopped when the page closed. Ask again to get an answer." : t.error,
    }));
    return { turns, history: s.history };
  } catch {
    return { turns: [], history: [] };
  }
}

export function saveSession(s: Saved): void {
  const keep = (turns: Turn[], history: Message[]) => sessionStorage.setItem(KEY, JSON.stringify({ turns: turns.map(({ started: _s, waitFrom: _w, ...t }) => t), history }));
  try {
    if (!s.turns.length) sessionStorage.removeItem(KEY);
    else keep(s.turns.slice(-MAX_TURNS), s.history);
  } catch {
    // too big for the tab's storage: keep the newest turns and drop Claude's side (a follow-up starts fresh)
    try {
      keep(s.turns.slice(-4), []);
    } catch {
      // storage refused: the conversation lasts as long as this page
    }
  }
}
