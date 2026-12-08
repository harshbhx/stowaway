// The agent's side of its trail: which places and species a lookup touched, and a recorder that numbers a
// session's lookups and keeps each one, then the answer, in the graph (engine/trail.ts, queries/trail/).
// The agent itself can read the trail with run_cypher but never write it: only this recorder does.
import type { TrailCall, TrailOp } from "../engine/trail";
import type { TraceQuery } from "./tools";

export type TrailSink = (op: TrailOp) => Promise<unknown>;

const PLACE = new Set(["place_id", "found_in_place_id", "from_place_id", "hypothetical_record_in"]);
const PLACES = new Set(["from_place_ids"]);
const SPECIES = new Set(["species_id"]);
const SPECIES_LIST = new Set(["species_ids"]);
const MAX = 60;

const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

/** The places and species a call was asked about or returned, found by the tools' own field names:
 *  place_id, species_id and their lists, a watch list's `species[].id`, and run_cypher's $place and $taxon. */
export function touchedBy(input: unknown, output: unknown): { places: number[]; species: number[] } {
  const places = new Set<number>();
  const species = new Set<number>();
  const walk = (v: unknown, parent: string, depth: number) => {
    if (depth > 6 || v === null || typeof v !== "object") return;
    if (Array.isArray(v)) {
      if (PLACES.has(parent)) v.filter(whole).forEach((x) => places.add(x));
      else if (SPECIES_LIST.has(parent)) v.filter(whole).forEach((x) => species.add(x));
      else if (parent !== "rows") v.forEach((x) => walk(x, parent, depth + 1));
      return;
    }
    for (const [k, x] of Object.entries(v)) {
      if (PLACE.has(k) && whole(x)) places.add(x);
      else if (SPECIES.has(k) && whole(x)) species.add(x);
      else if (k === "id" && parent === "species" && whole(x)) species.add(x);
      else if (parent === "params" && k === "place" && whole(x)) places.add(x);
      else if (parent === "params" && k === "taxon" && whole(x)) species.add(x);
      else walk(x, k, depth + 1);
    }
  };
  walk(input, "", 0);
  walk(output, "", 0);
  return { places: [...places].slice(0, MAX), species: [...species].slice(0, MAX) };
}

export interface CallRecord {
  name: string;
  title: string;
  kind: "read" | "action";
  input: Record<string, unknown>;
  ok: boolean;
  queries: TraceQuery[];
  error?: string;
  output?: unknown;
}

/** Keeps one session's lookups and answers. Writes go out in order, one after another; a write that fails
 *  never stops an answer (the trail is a record of the work, not part of it). */
export class TrailRecorder {
  private seq = 0;
  private turnNo = 0;
  private ask = "";
  private by = "planner";
  private model: string | null = null;
  private seqs: number[] = [];
  private chain: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly sink: TrailSink,
    readonly session: string,
    private readonly origin: TrailCall["origin"],
    private readonly onError: (e: Error) => void = () => {},
  ) {}

  /** A new question: the calls that follow belong to it. Returns its turn number. */
  begin(ask: string, by: string, model: string | null = null): number {
    this.turnNo++;
    this.ask = ask.slice(0, 500);
    this.by = by;
    this.model = model;
    this.seqs = [];
    return this.turnNo;
  }

  get turn(): number {
    return this.turnNo;
  }

  call(c: CallRecord): void {
    const seq = ++this.seq;
    this.seqs.push(seq);
    const touched = c.ok ? touchedBy(c.input, c.output) : { places: [], species: [] };
    let input = "";
    try {
      input = JSON.stringify(c.input).slice(0, 2000);
    } catch {
      input = "{}";
    }
    const call: TrailCall = {
      session: this.session,
      seq,
      turn: this.turnNo,
      ts: Date.now(),
      origin: this.origin,
      by: this.by,
      model: this.model,
      name: c.name,
      title: c.title,
      ask: this.ask,
      status: !c.ok ? "rolled_back" : c.kind === "read" ? "read" : "committed",
      rows: c.queries.reduce((a, q) => a + q.rows, 0),
      ms: Number(c.queries.reduce((a, q) => a + q.ms, 0).toFixed(1)),
      queries: c.queries.length,
      input,
      error: c.ok ? null : (c.error ?? "refused").slice(0, 500),
      ...touched,
    };
    this.push({ op: "call", call });
  }

  /** Keep the answer, linked to every lookup of this turn. Resolves to whether it is in the graph. */
  answer(text: string, ms: number): Promise<boolean> {
    return this.push({
      op: "answer",
      answer: { session: this.session, turn: this.turnNo, ts: Date.now(), ask: this.ask, text: text.slice(0, 8000), by: this.by, model: this.model, ms: Math.round(ms), seqs: [...this.seqs] },
    });
  }

  /** Resolves once every write so far has been made. */
  settled(): Promise<unknown> {
    return this.chain;
  }

  private push(op: TrailOp): Promise<boolean> {
    const done = this.chain.then(() => this.sink(op)).then(
      () => true,
      (e: Error) => {
        this.onError(e);
        return false;
      },
    );
    this.chain = done;
    return done;
  }
}

/** A fresh session id: random, made in this browser, never sent anywhere. */
export function sessionId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `s-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
