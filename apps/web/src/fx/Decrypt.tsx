// Text that resolves out of noise, left to right, once it scrolls into view. Used for the seal's hash.
// Pattern: React Bits "Decrypted Text" (sequential reveal over a character set). Rewritten small.
import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "motion/react";

export function Decrypt({ text, charset = "0123456789abcdef", stepMs = 16 }: { text: string; charset?: string; stepMs?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (!inView || reduce) {
      setShown(text);
      return;
    }
    let n = 0;
    const noise = (k: number) => Array.from({ length: k }, () => charset[Math.floor(Math.random() * charset.length)]).join("");
    setShown(noise(text.length));
    const timer = setInterval(() => {
      n += 1;
      setShown(text.slice(0, n) + noise(text.length - n));
      if (n >= text.length) clearInterval(timer);
    }, stepMs);
    return () => clearInterval(timer);
  }, [inView, reduce, text, charset, stepMs]);
  return (
    <span ref={ref}>
      <span aria-hidden="true">{shown}</span>
      <span className="visually-hidden">{text}</span>
    </span>
  );
}
