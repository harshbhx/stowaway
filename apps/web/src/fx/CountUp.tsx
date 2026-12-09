// A number that counts up once, when it first scrolls into view.
// Pattern: React Bits "Count Up" (a spring on a motion value, started by useInView). Rewritten for this
// project: fixed decimals, a suffix, and the final value always present for screen readers.
import { useContext, useEffect, useRef } from "react";
import { useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { OpenedBefore } from "../ui/app/AppPage";

export function CountUp({ to, from = 0, decimals = 0, suffix = "", duration = 1.4, delay = 0 }: { to: number; from?: number; decimals?: number; suffix?: string; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  // a page opened again in this visit shows its figures as they are, like reduced motion
  const still = useReducedMotion();
  const again = useContext(OpenedBefore);
  const reduce = still || again;
  const value = useMotionValue(from);
  const spring = useSpring(value, { damping: 20 + 40 / duration, stiffness: 100 / duration });
  const inView = useInView(ref, { once: true });
  const text = (n: number) => n.toLocaleString("en", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;

  useEffect(() => {
    if (ref.current) ref.current.textContent = text(reduce ? to : from);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      if (ref.current) ref.current.textContent = text(to);
      return;
    }
    const timer = setTimeout(() => value.set(to), delay * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, to, reduce]);
  useEffect(
    () =>
      spring.on("change", (v) => {
        if (ref.current) ref.current.textContent = text(v);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spring, decimals, suffix],
  );
  return (
    <>
      <span ref={ref} aria-hidden="true" />
      <span className="visually-hidden">{text(to)}</span>
    </>
  );
}
