// Renders an answer's light markdown (paragraphs, headings, lists, tables, **bold**, *italic*, `code`, [links](...)) as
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

const BULLET = /^\s*[-*•] +/;
const NUMBERED = /^\s*(\d+)[.)] +/;
const HEADING = /^#{1,4} +(.*)$/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function cells(row: string): string[] {
  return row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "h"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; start: number; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

/** Line by line, so a list or a table may follow a heading line in the same block, as models write them. */
export function blocks(text: string): Block[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = HEADING.exec(line.trim());
    if (h) { out.push({ kind: "h", text: h[1] }); i++; continue; }
    if (TABLE_ROW.test(line) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1])) {
      const head = cells(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i])) rows.push(cells(lines[i++]));
      out.push({ kind: "table", head, rows });
      continue;
    }
    if (BULLET.test(line)) {
      const items: string[] = [];
      while (i < lines.length && BULLET.test(lines[i])) items.push(lines[i++].replace(BULLET, ""));
      out.push({ kind: "ul", items });
      continue;
    }
    const num = NUMBERED.exec(line);
    if (num) {
      const items: string[] = [];
      while (i < lines.length && NUMBERED.test(lines[i])) items.push(lines[i++].replace(NUMBERED, ""));
      out.push({ kind: "ol", start: Number(num[1]), items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !HEADING.test(lines[i].trim()) && !BULLET.test(lines[i]) && !NUMBERED.test(lines[i])
      && !(TABLE_ROW.test(lines[i]) && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1]))) para.push(lines[i++].trim());
    out.push({ kind: "p", lines: para });
  }
  return out;
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="ask-md">
      {blocks(text).map((b, i) => {
        const k = `${i}`;
        switch (b.kind) {
          case "h":
            return <h3 key={k} className="ask-h">{inline(b.text, k)}</h3>;
          case "ul":
            return <ul key={k}>{b.items.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</ul>;
          case "ol":
            return <ol key={k} start={b.start}>{b.items.map((t, j) => <li key={j}>{inline(t, `${k}-${j}`)}</li>)}</ol>;
          case "table":
            return (
              <div key={k} className="ask-table-wrap" role="region" aria-label="Table from the answer" tabIndex={0}>
                <table className="ask-table">
                  <thead><tr>{b.head.map((c, j) => <th key={j} scope="col">{inline(c, `${k}-h${j}`)}</th>)}</tr></thead>
                  <tbody>{b.rows.map((r, ri) => <tr key={ri}>{b.head.map((_, j) => <td key={j}>{inline(r[j] ?? "", `${k}-${ri}-${j}`)}</td>)}</tr>)}</tbody>
                </table>
              </div>
            );
          default:
            return <p key={k}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l, `${k}-${j}`)}</span>)}</p>;
        }
      })}
    </div>
  );
}
