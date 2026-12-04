// "About 6 in every 100": a ten-by-ten grid of squares with the hits filled. Frequencies read better than
// percentages or error bars for people who don't work with numbers (Franconeri et al., 2021), so the
// track record is shown this way wherever a newcomer meets it. The sentence beside it carries the number.
import type { CSSProperties } from "react";
import { Text } from "@astryxdesign/core/Text";

export function PerHundred({ value, tone = "arrived", label, caption }: { value: number; tone?: "arrived" | "quiet"; label: string; caption?: string }) {
  const filled = Math.round(value);
  return (
    <figure className={`per100 ${tone}`}>
      <span className="per100-grid" role="img" aria-label={`${label}: about ${fmt(value)} in every 100`}>
        {Array.from({ length: 100 }, (_, i) => <i key={i} className={i < filled ? "on" : undefined} style={{ "--i": i } as CSSProperties} />)}
      </span>
      <figcaption>
        <b>{label}</b>
        <span className="num">about {fmt(value)} in 100</span>
        {caption && <Text type="supporting">{caption}</Text>}
      </figcaption>
    </figure>
  );
}

/** A route's strength, a share, as a number in every 100 to one decimal: 0.023 → "2.3". */
export const in100 = (q: number) => (q * 100).toFixed(1);

/** Whole numbers from 1 up (6.0 → "6", 2.33 → "2"); under 1 keeps one decimal (0.34 → "0.3"). */
export function fmt(v: number): string {
  return v >= 1 ? String(Math.round(v)) : v.toFixed(1);
}

/** The same squares for a small count, like one place's list: `filled` of `of`, ten to a row. */
export function Squares({ filled, of, label }: { filled: number; of: number; label: string }) {
  return (
    <span className="per100 arrived">
      <span className="per100-grid" role="img" aria-label={label}>
        {Array.from({ length: of }, (_, i) => <i key={i} className={i < filled ? "on" : undefined} />)}
      </span>
    </span>
  );
}
