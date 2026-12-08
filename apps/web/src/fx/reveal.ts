// Sections below the fold rise in as they scroll into view. Nothing is hidden that is already on screen, with
// reduced motion, or without IntersectionObserver; leaving the page puts every section back as it was.
import { useEffect } from "react";

export function useReveal(selector: string) {
  useEffect(() => {
    if (typeof IntersectionObserver !== "function" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const below = [...document.querySelectorAll<HTMLElement>(selector)].filter((e) => e.getBoundingClientRect().top > innerHeight * 0.92);
    for (const e of below) e.dataset.reveal = "wait";
    const io = new IntersectionObserver(
      (seen) => {
        for (const s of seen) {
          if (!s.isIntersecting) continue;
          (s.target as HTMLElement).dataset.reveal = "in";
          io.unobserve(s.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    below.forEach((e) => io.observe(e));
    return () => {
      io.disconnect();
      for (const e of below) delete e.dataset.reveal;
    };
  }, [selector]);
}
