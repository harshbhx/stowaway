// Renders an answer's light markdown (paragraphs, lists, **bold**, *italic*, `code`, [links](...)) as
// React elements. Never as HTML: an answer is text from a model, so nothing in it can run.
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";

// links, ***bold italic***, **bold** (may hold *italic*), *italic*, `code`
const INLINE = /(\[([^\]]+)\]\(([^)\s]+)\))|(\*\*\*([^*]+)\*\*\*)|(\*\*(.+?)\*\*)|(\*([^*\s][^*]*?)\*)|(`([^`]+)`)/g;

function safeHref(href: string): string | null {
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  try {
    const u = new URL(href);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1]) {
      const href = safeHref(m[3]);
      if (!href) out.push(m[2]);
      else if (href.startsWith("/")) out.push(<RouterLink key={k} to={href} className="ask-link">{inline(m[2], k)}</RouterLink>);
      else out.push(<a key={k} href={href} className="ask-link" target="_blank" rel="noreferrer noopener">{inline(m[2], k)}</a>);
    } else if (m[4]) out.push(<strong key={k}><em>{m[5]}</em></strong>);
    else if (m[6]) out.push(<strong key={k}>{inline(m[7], k)}</strong>);
    else if (m[8]) out.push(<em key={k}>{inline(m[9], k)}</em>);
    else if (m[10]) out.push(<code key={k}>{m[11]}</code>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="ask-md">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*] /.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*] /, ""), `${i}-${j}`)}</li>)}</ul>;
        if (lines.every((l) => /^\s*\d+\. /.test(l))) {
          const start = Number(/^\s*(\d+)\./.exec(lines[0])![1]);
          return <ol key={i} start={start}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+\. /, ""), `${i}-${j}`)}</li>)}</ol>;
        }
        const h = /^#{1,4} (.*)$/.exec(b);
        if (h && lines.length === 1) return <h3 key={i} className="ask-h">{inline(h[1], `${i}`)}</h3>;
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l, `${i}-${j}`)}</span>)}</p>;
      })}
    </div>
  );
}
