// Scrolling on Ask that never fights the reader. The page moves itself in two places: a new question is brought to the
// top of the view, and a drawing's "Show the lookup" brings that lookup's card into view. Both glide (or jump, with
// reduced motion) and both give way at once to the reader: a wheel, a touch, or a scrolling key stops the glide where it
// is. The site sets `scroll-behavior: smooth` on the page, so every jump here says `instant` outright.

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The element that scrolls the conversation: the app's content region on a desktop, the page on a phone. */
export function scrollerOf(el: Element): HTMLElement {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if ((y === "auto" || y === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

const KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
let stopLast: (() => void) | null = null;

/** Scroll so `el`'s top sits at its scroll-margin from the top of the view. Returns a function that stops it. */
export function glideTo(el: Element, opts: { only?: "if-needed" } = {}): () => void {
  stopLast?.();
  const box = scrollerOf(el);
  const view = box === document.scrollingElement ? { top: 0, bottom: innerHeight } : box.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  if (opts.only === "if-needed" && r.top >= view.top + margin && r.top <= view.top + (view.bottom - view.top) * 0.4) return () => {};
  const top = Math.max(0, Math.min(box.scrollTop + r.top - view.top - margin, box.scrollHeight - box.clientHeight));
  if (Math.abs(top - box.scrollTop) < 2) return () => {};
  if (still()) {
    box.scrollTo({ top, behavior: "instant" });
    return () => {};
  }
  // the reader takes over: stop the glide where it is
  const stop = () => {
    off();
    box.scrollTo({ top: box.scrollTop, behavior: "instant" });
  };
  const onKey = (e: KeyboardEvent) => KEYS.has(e.key) && !(e.target instanceof HTMLElement && e.target.isContentEditable) && stop();
  const off = () => {
    removeEventListener("wheel", stop, true);
    removeEventListener("touchstart", stop, true);
    removeEventListener("keydown", onKey, true);
    clearTimeout(done);
    if (stopLast === stop) stopLast = null;
  };
  addEventListener("wheel", stop, { capture: true, passive: true });
  addEventListener("touchstart", stop, { capture: true, passive: true });
  addEventListener("keydown", onKey, true);
  // a glide is over in well under a second; after that there is nothing to stop
  const done = setTimeout(off, 1200);
  stopLast = stop;
  box.scrollTo({ top, behavior: "smooth" });
  return stop;
}
