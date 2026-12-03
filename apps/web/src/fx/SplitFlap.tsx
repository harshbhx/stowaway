// Split-flap tiles, like the code and time on an arrivals board. When the text changes, each tile flips
// through a couple of other glyphs and lands on the new one.
// Pattern: React Bits "Split Flap Text" (two fixed halves, two rotating leaves per tile). Rewritten small:
// no word cycling, no glare, and it only flips the tiles that actually change.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
type Tile = { cur: string; next: string; tick: number };
const still = (s: string): Tile[] => [...s].map((c) => ({ cur: c, next: c, tick: 0 }));

export function SplitFlap({ text, label, flips = 2, flipMs = 80, stagger = 50 }: { text: string; label?: string; flips?: number; flipMs?: number; stagger?: number }) {
  const target = text.toUpperCase();
  const reduce = useReducedMotion();
  const [tiles, setTiles] = useState<Tile[]>(() => still(target));
  const shown = useRef(tiles);
  shown.current = tiles;

  useEffect(() => {
    const now = shown.current;
    if (reduce || now.length !== target.length) {
      setTiles(still(target));
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    [...target].forEach((ch, i) => {
      if (now[i].next === ch) return;
      const run = [...Array.from({ length: flips }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]), ch];
      run.forEach((glyph, k) =>
        timers.push(setTimeout(() => setTiles((ts) => ts.map((t, j) => (j === i ? { cur: t.next, next: glyph, tick: t.tick + 1 } : t))), i * stagger + k * flipMs * 2)),
      );
    });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduce]);

  return (
    <span className="flaps" role="img" aria-label={label ?? text} style={{ "--flap-ms": `${flipMs}ms` } as CSSProperties}>
      {tiles.map((t, i) => (
        <span className="flap" key={i} aria-hidden="true">
          <span className="flap-half top"><span>{t.next}</span></span>
          <span className="flap-half bottom"><span>{t.cur}</span></span>
          {t.tick > 0 && <span className="flap-leaf front" key={`f${t.tick}`}><span>{t.cur}</span></span>}
          {t.tick > 0 && <span className="flap-leaf back" key={`b${t.tick}`}><span>{t.next}</span></span>}
        </span>
      ))}
    </span>
  );
}
