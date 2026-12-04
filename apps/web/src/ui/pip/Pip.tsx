// Pip on a page: the SVG from pipSvg.ts with a little life. Pip blinks now and then, and when
// `follow` is set its eyes follow the pointer. Both stop under reduced motion (pip.css and the check
// below). Pip is decorative (aria-hidden); whatever Pip stands for, the page also says in words.
import { useEffect, useMemo, useRef } from "react";
import { pipSvg, type PipMood } from "./pipSvg";
import { usePipPrefs } from "./prefs";

export interface PipProps {
  mood?: PipMood;
  crate?: boolean;
  /** width and height in pixels */
  size?: number;
  /** eyes follow the pointer */
  follow?: boolean;
  className?: string;
}

export function Pip({ mood = "idle", crate = false, size = 64, follow = false, className }: PipProps) {
  const { on } = usePipPrefs();
  const ref = useRef<HTMLSpanElement>(null);
  const svg = useMemo(() => pipSvg({ mood, crate }), [mood, crate]);

  useEffect(() => {
    const el = ref.current;
    if (!follow || !el || mood === "happy") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    const apply = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const dx = px - (r.left + r.width / 2);
      const dy = py - (r.top + r.height * 0.38);
      const d = Math.hypot(dx, dy) || 1;
      const reach = 2.6 * Math.min(1, d / 260); // in Pip's own units: pupils stay inside the eyes
      el.style.setProperty("--lx", `${((dx / d) * reach).toFixed(2)}px`);
      el.style.setProperty("--ly", `${((dy / d) * reach).toFixed(2)}px`);
    };
    const move = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [follow, mood]);

  if (!on) return null;
  return (
    <span
      ref={ref}
      className={`pip${className ? ` ${className}` : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
