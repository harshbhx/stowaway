// Whether Pip shows, and which page notes the visitor has closed. Kept in this browser only.
// Pip is pulled, not pushed: every note can be closed, closing is remembered, and Pip can be
// turned off everywhere from the sidebar (the page's words stay; only the drawing goes).
import { useSyncExternalStore } from "react";

export interface PipPrefs {
  on: boolean;
  closed: string[];
  /** pages whose note has been shown once: after that it waits, folded, until asked for */
  seen: string[];
}

const KEY = "stowaway.pip.v1";
const DEFAULT: PipPrefs = { on: true, closed: [], seen: [] };

function read(): PipPrefs {
  if (typeof localStorage === "undefined") return DEFAULT;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<PipPrefs> | null;
    if (v && typeof v.on === "boolean" && Array.isArray(v.closed)) {
      const strings = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []);
      return { on: v.on, closed: strings(v.closed), seen: strings(v.seen) };
    }
  } catch {
    // a hand-edited or old value: start again
  }
  return DEFAULT;
}

let state: PipPrefs = read();
const subs = new Set<() => void>();

function save(next: PipPrefs) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode or storage full: the choice holds for this visit
  }
}

function write(next: PipPrefs) {
  save(next);
  subs.forEach((f) => f());
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};

// Whether a page's note opens by itself is decided once per page load, so every component on the page,
// and React's double render in development, gets the same answer.
const firstLook = new Map<string, boolean>();

/** True the first time this browser shows a page's note; it is then remembered as seen. A note opens by
 *  itself only then (one unprompted appearance, per Nielsen Norman Group on onboarding); later visits
 *  start folded, so returning visitors reach the content first. */
export function isFirstLook(id: string): boolean {
  const known = firstLook.get(id);
  if (known !== undefined) return known;
  const first = !state.seen.includes(id);
  firstLook.set(id, first);
  // saved without notifying: this runs while a page renders, and nothing on screen reads `seen`
  if (first) save({ ...state, seen: [...state.seen, id] });
  return first;
}

export function usePipPrefs() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  return {
    on: s.on,
    setOn: (on: boolean) => write({ ...state, on }),
    isClosed: (id: string) => s.closed.includes(id),
    setClosed: (id: string, closed: boolean) =>
      write({ ...state, closed: closed ? [...new Set([...state.closed, id])] : state.closed.filter((x) => x !== id) }),
  };
}
