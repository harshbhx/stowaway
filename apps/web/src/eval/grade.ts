// Grading for the agent evaluation (apps/web/eval/questions.json). Every answer ends with one line,
// "ANSWER: ...", in the form its question asks for; this file reads that line, matches the names in it to the
// gold answer's species or places, and scores it by the question's rule. Deterministic: no model judges.

export interface SpeciesRef {
  kind: "species";
  id: number;
  name: string;
  common: string | null;
  /** other names an officer might use, e.g. "rock pigeon" */
  aliases?: string[];
}

export interface PlaceRef {
  kind: "place";
  id: number;
  name: string;
  aliases?: string[];
}

export type Entity = SpeciesRef | PlaceRef;

export type Rule =
  /** an ordered top k: pass when at least pass_at of the answer's first k items are in the gold top k */
  | { kind: "topk"; k: number; pass_at: number }
  /** an exact set: pass when every gold item is named and nothing else is */
  | { kind: "set" }
  /** one name: pass when the answer's first item is the gold item */
  | { kind: "item" }
  /** a number: pass when it is within max(tolerance_abs, tolerance_rel × gold) of the gold value */
  | { kind: "number"; tolerance_abs?: number; tolerance_rel?: number };

export type Gold =
  /** also_accept: items tied with the last gold item (equal score or count), accepted in its place */
  | { kind: "entities"; items: Entity[]; also_accept?: Entity[] }
  | { kind: "number"; value: number };

export interface Grade {
  /** no_answer: the reply has no ANSWER line, so there is nothing to grade */
  status: "graded" | "no_answer";
  pass: boolean;
  /** 0..1: share of the top k found, F1 for a set, 1 or 0 for an item or a number */
  score: number;
  matched: string[];
  missed: string[];
  /** answer items that match no gold item */
  extra: string[];
  value?: number | null;
  detail: string;
}

/** Lower case, no accents or punctuation, single spaces, no leading "the". */
export function norm(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the /, "");
}

/** The last line that starts with ANSWER:, markdown emphasis allowed; null when there is none. */
export function answerLine(text: string): string | null {
  let found: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[*_`]/g, "").trim();
    const m = /^(?:[>#-]\s*)*answer\s*:\s*(.*)$/i.exec(line);
    if (m) found = m[1].trim();
  }
  return found;
}

const NONE = new Set(["none", "no", "nothing", "none of them", "no species", "n a", "na"]);

/** The items of an answer line: split on semicolons (or on commas when there are none), numbering removed. */
export function splitItems(line: string): string[] {
  const body = line.trim().replace(/\.$/, "");
  let parts = body.split(";");
  if (parts.length === 1 && body.includes(",")) parts = body.split(",");
  return parts
    .map((p) => p.trim().replace(/^(?:\d+[.)]|[-•])\s*/, "").trim())
    .filter((p) => p && !NONE.has(norm(p)));
}

/** The first number in an answer line ("3,271" reads as 3271); null when there is none. */
export function parseNumber(line: string): number | null {
  const m = /-?\d[\d,]*(?:\.\d+)?/.exec(line);
  if (!m) return null;
  const v = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
}

/** The ways one answer item can be read: whole, without its brackets, each bracket's content, each side of a dash. */
function readings(item: string): string[] {
  const out = new Set<string>([norm(item)]);
  const bare = item.replace(/\([^)]*\)|\[[^\]]*\]/g, " ");
  out.add(norm(bare));
  for (const m of item.matchAll(/\(([^)]*)\)/g)) out.add(norm(m[1]));
  for (const side of bare.split(/\s[-–—:]\s|\//)) out.add(norm(side));
  out.delete("");
  return [...out];
}

const binomial = (s: string) => s.split(" ").slice(0, 2).join(" ");

/** The names an entity answers to. A one-word common name ("Thrips", "Weevil") is too vague to count. */
export function namesOf(e: Entity): string[] {
  const names = [e.name, ...(e.aliases ?? [])];
  if (e.kind === "species" && e.common && e.common.trim().split(/\s+/).length >= 2) names.push(e.common);
  return [...new Set(names.map(norm).filter(Boolean))];
}

/** Does one answer item name this entity? A species also answers to its genus and species words
 *  (so "Aedes albopictus Skuse" and "Diabrotica virgifera" both count). */
export function itemMatches(item: string, e: Entity): boolean {
  const names = namesOf(e);
  const sci = norm(e.name);
  return readings(item).some((r) => {
    if (names.includes(r)) return true;
    return e.kind === "species" && r.split(" ").length >= 2 && sci.split(" ").length >= 2 && binomial(r) === binomial(sci);
  });
}

/** Match answer items to gold entities in order; each entity counts once, a repeat is ignored. */
export function matchItems(items: string[], gold: Entity[]): { hits: Entity[]; extra: string[] } {
  const hits: Entity[] = [];
  const extra: string[] = [];
  for (const item of items) {
    const e = gold.find((g) => itemMatches(item, g));
    if (!e) extra.push(item);
    else if (!hits.includes(e)) hits.push(e);
  }
  return { hits, extra };
}

const label = (e: Entity) => (e.kind === "species" && e.common ? `${e.common} (${e.name})` : e.name);

export interface Gradable {
  rule: Rule;
  gold: Gold;
}

/** Grade one reply against its question's gold answer. */
export function grade(q: Gradable, text: string): Grade {
  const line = answerLine(text);
  if (line === null) return { status: "no_answer", pass: false, score: 0, matched: [], missed: [], extra: [], detail: "no ANSWER line" };
  const { rule, gold } = q;

  if (rule.kind === "number") {
    if (gold.kind !== "number") throw new Error("a number rule needs a number gold");
    const value = parseNumber(line);
    const tol = Math.max(rule.tolerance_abs ?? 0, (rule.tolerance_rel ?? 0) * Math.abs(gold.value));
    const pass = value !== null && Math.abs(value - gold.value) <= tol + 1e-9;
    const detail = value === null ? "no number in the answer" : `${value} against ${gold.value} (±${Number(tol.toFixed(2))})`;
    return { status: "graded", pass, score: pass ? 1 : 0, matched: pass ? [String(gold.value)] : [], missed: pass ? [] : [String(gold.value)], extra: [], value, detail };
  }

  if (gold.kind !== "entities") throw new Error(`a ${rule.kind} rule needs an entities gold`);
  // an item tied with the last gold item counts in its place
  const accept = [...gold.items, ...(gold.also_accept ?? [])];
  const items = splitItems(line);

  if (rule.kind === "item") {
    const pass = items.length > 0 && accept.some((e) => itemMatches(items[0], e));
    return {
      status: "graded",
      pass,
      score: pass ? 1 : 0,
      matched: pass ? [items[0]] : [],
      missed: pass ? [] : gold.items.map(label),
      extra: pass ? [] : items.slice(0, 1),
      detail: pass ? "right" : `answered ${items[0] ?? "nothing"}`,
    };
  }

  if (rule.kind === "topk") {
    const { hits, extra } = matchItems(items.slice(0, rule.k), accept);
    const n = Math.min(hits.length, rule.k);
    const missed = gold.items.filter((e) => !hits.includes(e)).map(label);
    return {
      status: "graded",
      pass: n >= rule.pass_at,
      score: n / rule.k,
      matched: hits.map(label),
      missed,
      extra,
      detail: `${n} of the top ${rule.k} (pass at ${rule.pass_at})${items.length < rule.k ? `; only ${items.length} named` : ""}`,
    };
  }

  // an exact set
  const { hits, extra } = matchItems(items, gold.items);
  const found = gold.items.filter((e) => hits.includes(e));
  const precision = items.length ? hits.length / (hits.length + extra.length) : gold.items.length ? 0 : 1;
  const recall = gold.items.length ? found.length / gold.items.length : extra.length ? 0 : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const pass = found.length === gold.items.length && extra.length === 0;
  return {
    status: "graded",
    pass,
    score: Number(f1.toFixed(3)),
    matched: found.map(label),
    missed: gold.items.filter((e) => !found.includes(e)).map(label),
    extra,
    detail: `${found.length} of ${gold.items.length} named, ${extra.length} wrong`,
  };
}

/** The reply a perfect agent would give: the gold answer in the question's format. Used by the dry run and the tests. */
export function oracleAnswer(q: Gradable): string {
  if (q.gold.kind === "number") return `ANSWER: ${q.gold.value}`;
  const items = q.rule.kind === "topk" ? q.gold.items.slice(0, q.rule.k) : q.gold.items;
  if (!items.length) return "ANSWER: none";
  return `ANSWER: ${items.map(label).join("; ")}`;
}
