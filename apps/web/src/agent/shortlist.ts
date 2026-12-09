// The shortlist: species a person has decided to watch for, per place. In the browser it lives in this
// browser's storage (it never leaves it); the MCP server keeps it in a file; tests keep it in memory.
import type { ShortlistItem, ShortlistStore } from "./tools";

/** One entry per species, place and "as of" year: adding the same species again for another year keeps the earlier one. */
function upsert(items: ShortlistItem[], item: ShortlistItem): ShortlistItem[] {
  const rest = items.filter((x) => !(x.species_id === item.species_id && x.place_id === item.place_id && x.as_of === item.as_of));
  return [...rest, item];
}

/** Every change makes a new array, so list() can return the same one until something changes
    (React's useSyncExternalStore relies on that). */
export function memoryShortlist(initial: ShortlistItem[] = [], save: (items: ShortlistItem[]) => void = () => {}): ShortlistStore & { replace(items: ShortlistItem[]): ShortlistItem[] } {
  let items: readonly ShortlistItem[] = [...initial];
  return {
    list: () => items as ShortlistItem[],
    add(item) {
      items = upsert([...items], item);
      save(items as ShortlistItem[]);
      return items as ShortlistItem[];
    },
    remove(species_id, place_id, as_of) {
      items = items.filter((x) => !(x.species_id === species_id && x.place_id === place_id && (as_of === undefined || x.as_of === as_of)));
      save(items as ShortlistItem[]);
      return items as ShortlistItem[];
    },
    /** Take the list as it is (another tab changed it): nothing is saved back. */
    replace(next) {
      items = [...next];
      return items as ShortlistItem[];
    },
  };
}

const KEY = "stowaway.shortlist.v1";

function readLocal(): ShortlistItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v as ShortlistItem[]) : [];
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();

/** The browser's shortlist. Storage can be missing (a private window); then it lasts as long as the tab. */
export const localShortlist: ShortlistStore & { subscribe(l: () => void): () => void } = (() => {
  const store = memoryShortlist(readLocal(), (items) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // storage refused: keep it for this tab only
    }
    for (const l of listeners) l();
  });
  // another tab changed the list: take its version, so every tab shows the same shortlist
  if (typeof window !== "undefined")
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY && e.key !== null) return;
      store.replace(readLocal());
      for (const l of listeners) l();
    });
  return {
    ...store,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
})();
