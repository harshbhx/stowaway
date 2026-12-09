// Where each page was scrolled, per entry in the browser's history, for this visit: going back (or forward) to
// a page puts it where it was. On a desktop the page's content region scrolls on its own; on a phone the page
// scrolls inside the app frame. A page opened afresh starts at the top, as before.
import { useLayoutEffect, type RefObject } from "react";

const kept = new Map<string, number>();

/** The element that scrolls the page: the content region itself on a desktop, else the nearest scrolling parent. */
function scroller(el: HTMLElement, narrow: boolean): HTMLElement {
  if (!narrow) return el;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if ((y === "auto" || y === "scroll") && p.scrollHeight > p.clientHeight) return p;
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement;
}

export function useScrollMemory(key: string, content: RefObject<HTMLElement | null>, narrow: boolean) {
  useLayoutEffect(() => {
    if (!content.current) return;
    const box = scroller(content.current, narrow);
    const want = kept.get(key);
    let raf = 0;
    if (want) {
      // the page may still be drawing what makes it tall enough: try for a moment, then give up
      const until = performance.now() + 1500;
      const go = () => {
        box.scrollTop = want;
        if (Math.abs(box.scrollTop - want) > 2 && performance.now() < until) raf = requestAnimationFrame(go);
      };
      go();
    }
    const save = () => kept.set(key, box.scrollTop);
    // a scroll the visitor makes stops the restoring
    const stop = () => cancelAnimationFrame(raf);
    box.addEventListener("scroll", save, { passive: true });
    box.addEventListener("wheel", stop, { passive: true });
    box.addEventListener("touchstart", stop, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      box.removeEventListener("scroll", save);
      box.removeEventListener("wheel", stop);
      box.removeEventListener("touchstart", stop);
    };
  }, [key, content, narrow]);
}
