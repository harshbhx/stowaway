// The agent evaluation (src/eval/, apps/web/eval/questions.json): the grader, the gold answers against the graph,
// the flat arm's tool, and the harness end to end with the scripted fake model, so a run with Claude measures
// Claude and not a bug here. No network and no key.
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { nodeHost, type NodeHost } from "../engine/nodeHost";
import { loadFlatTables, queryTable, type FlatTables } from "./flat";
import { answerLine, grade, itemMatches, oracleAnswer, parseNumber, splitItems, type Entity, type Gradable } from "./grade";
import { ALL_ARMS, ARMS, runEval, systemFor, toolsFor, TOOLS_NOTE } from "./harness";
import type { QuestionsFile } from "./main";
import { anthropicClient, ApiError, callCeiling, checkKey, costOf, fakeClient, PRICES, PRICES_AS_OF } from "./model";
import { placeboDiffers } from "./main";
import { PLACEBO_SEED, shuffleRoutes } from "./placebo";
import { summarise } from "./report";
import type { RoutesFile } from "../engine/graph";
import { buildQuestions, SPECS, type Question } from "./questions";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const graphDir = `${root}apps/web/public/graph/`;
const file = JSON.parse(readFileSync(`${root}apps/web/eval/questions.json`, "utf8")) as QuestionsFile;
const byId = (id: string) => file.questions.find((q) => q.id === id)!;

const sp = (id: number, name: string, common: string | null, aliases?: string[]): Entity => ({ kind: "species", id, name, common, ...(aliases ? { aliases } : {}) });
const pl = (id: number, name: string, aliases?: string[]): Entity => ({ kind: "place", id, name, ...(aliases ? { aliases } : {}) });
const tiger = sp(6178, "Aedes albopictus", "Asian tiger mosquito");
const thrips = sp(13341, "Thrips palmi", "Thrips", ["melon thrips"]);
const rootworm = sp(8490, "Diabrotica virgifera virgifera", "Western corn rootworm");
const uk = pl(91, "United Kingdom", ["UK", "Great Britain"]);

describe("reading an answer", () => {
  it("takes the last ANSWER line, bold or not", () => {
    expect(answerLine("Some reasoning.\nANSWER: 12\nmore\n**ANSWER:** 14")).toBe("14");
    expect(answerLine("> - Answer: Spain")).toBe("Spain");
    expect(answerLine("The answer is 12.")).toBeNull();
  });
  it("splits on semicolons, or commas when there are none, and drops numbering and 'none'", () => {
    expect(splitItems("1. Aedes albopictus; 2) Thrips palmi.")).toEqual(["Aedes albopictus", "Thrips palmi"]);
    expect(splitItems("Spain, Norway, Belgium")).toEqual(["Spain", "Norway", "Belgium"]);
    expect(splitItems("None")).toEqual([]);
  });
  it("reads numbers with thousands separators", () => {
    expect(parseNumber("about 3,271 species")).toBe(3271);
    expect(parseNumber("rank 85 (up from 368)")).toBe(85);
    expect(parseNumber("not ranked")).toBeNull();
  });
});

describe("matching names", () => {
  it("knows a species by its scientific name, with or without author or subspecies, its common name or an alias", () => {
    expect(itemMatches("Asian tiger mosquito (Aedes albopictus)", tiger)).toBe(true);
    expect(itemMatches("Aedes albopictus Skuse, 1894", tiger)).toBe(true);
    expect(itemMatches("asian tiger mosquito", tiger)).toBe(true);
    expect(itemMatches("Diabrotica virgifera", rootworm)).toBe(true);
    expect(itemMatches("melon thrips", thrips)).toBe(true);
    expect(itemMatches("Aedes aegypti", tiger)).toBe(false);
  });
  it("does not take a one-word common name as a match", () => {
    expect(itemMatches("thrips", thrips)).toBe(false);
  });
  it("knows a place by its name or an alias, and not by part of another name", () => {
    expect(itemMatches("UK", uk)).toBe(true);
    expect(itemMatches("the United Kingdom", uk)).toBe(true);
    expect(itemMatches("Niger", pl(1, "Nigeria"))).toBe(false);
    expect(itemMatches("Papua New Guinea", pl(2, "Guinea"))).toBe(false);
  });
});

describe("grading", () => {
  const topk: Gradable = { rule: { kind: "topk", k: 3, pass_at: 2 }, gold: { kind: "entities", items: [pl(1, "Barbados"), pl(2, "Dominican Republic"), pl(3, "Argentina")], also_accept: [pl(4, "Cuba")] } };
  it("passes a top k with enough of the first k names, ties accepted", () => {
    expect(grade(topk, "ANSWER: Argentina; Barbados; Brazil")).toMatchObject({ pass: true, score: 2 / 3 });
    expect(grade(topk, "ANSWER: Cuba; Barbados; Brazil")).toMatchObject({ pass: true });
    expect(grade(topk, "ANSWER: Brazil; Peru; Chile; Barbados; Argentina")).toMatchObject({ pass: false, score: 0 });
    expect(grade(topk, "ANSWER: Barbados")).toMatchObject({ pass: false, score: 1 / 3 });
  });
  it("passes a set only when exact", () => {
    const set: Gradable = { rule: { kind: "set" }, gold: { kind: "entities", items: [tiger, thrips] } };
    expect(grade(set, "ANSWER: Thrips palmi; Asian tiger mosquito").pass).toBe(true);
    expect(grade(set, "ANSWER: Thrips palmi; Asian tiger mosquito; Apis mellifera")).toMatchObject({ pass: false, extra: ["Apis mellifera"] });
    expect(grade(set, "ANSWER: Aedes albopictus").pass).toBe(false);
    expect(grade(set, "ANSWER: none").pass).toBe(false);
  });
  it("passes a number within its tolerance", () => {
    expect(grade({ rule: { kind: "number", tolerance_rel: 0.03 }, gold: { kind: "number", value: 832 } }, "ANSWER: 850").pass).toBe(true);
    expect(grade({ rule: { kind: "number", tolerance_rel: 0.03 }, gold: { kind: "number", value: 832 } }, "ANSWER: 860").pass).toBe(false);
    expect(grade({ rule: { kind: "number", tolerance_abs: 0 }, gold: { kind: "number", value: 2004 } }, "ANSWER: 2004").pass).toBe(true);
  });
  it("fails a reply with no ANSWER line, and says so", () => {
    expect(grade({ rule: { kind: "item" }, gold: { kind: "entities", items: [uk] } }, "The United Kingdom.")).toMatchObject({ status: "no_answer", pass: false });
  });
  it("passes the gold answer of every question, and fails a wrong one", () => {
    for (const q of file.questions) {
      expect(grade(q, `Reasoning.\n\n${oracleAnswer(q)}`).pass, q.id).toBe(true);
      const wrong = q.gold.kind === "number" ? `ANSWER: ${q.gold.value + 1000}` : "ANSWER: Atlantis; Lemuria; Thule; Mu; Avalon";
      expect(grade(q, wrong).pass, q.id).toBe(false);
    }
  });
});

describe("the question set", () => {
  it("has 20 to 30 questions in three kinds, with unique ids and reference calls to real tools", () => {
    expect(file.questions.length).toBeGreaterThanOrEqual(20);
    expect(file.questions.length).toBeLessThanOrEqual(30);
    expect(new Set(file.questions.map((q) => q.id)).size).toBe(file.questions.length);
    expect(new Set(file.questions.map((q) => q.category))).toEqual(new Set(["route model", "connected records", "single records"]));
    const tools = new Set(toolsFor("graph").map((t) => t.name));
    for (const q of file.questions) for (const c of q.reference_calls) expect(tools.has(c.name), `${q.id}: ${c.name}`).toBe(true);
  });
  it("is the one the specs describe, on the graph the site ships", () => {
    const core = JSON.parse(readFileSync(`${graphDir}core.json`, "utf8")) as { store: { sha256: string } };
    expect(file.graph_sha256).toBe(core.store.sha256);
    expect(file.questions.map(({ id, question, format, rule }) => ({ id, question, format, rule }))).toEqual(SPECS.map(({ id, question, format, rule }) => ({ id, question, format, rule })));
  });
});

describe("on the graph", () => {
  let host: NodeHost;
  let fresh: Question[];
  let flat: FlatTables;

  beforeAll(async () => {
    host = nodeHost({ graphDir, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm` });
    fresh = await buildQuestions(host);
    flat = loadFlatTables(graphDir);
  }, 240_000);

  it.each(file.questions.map((q) => [q.id]))("the gold answer of %s still matches the graph", (id) => {
    const now = fresh.find((q) => q.id === id)!;
    expect(now.gold).toEqual(byId(id).gold);
    expect(now.reference_calls).toEqual(byId(id).reference_calls);
  });

  it("gives the flat arm the same records, filtered and counted", () => {
    expect(queryTable(flat, { table: "first_records", limit: 1 })).toMatchObject({ total_rows: 79_621 });
    expect(queryTable(flat, { table: "places", limit: 1 })).toMatchObject({ total_rows: 267 });
    // the same count the gold answer takes from the graph, the flat way
    const spain = queryTable(flat, { table: "first_records", where: [{ column: "place", op: "eq", value: "spain" }, { column: "group", op: "eq", value: "insects" }, { column: "year", op: "between", value: [1991, 2000] }], columns: ["species_id"], limit: 200 }) as { rows: { species_id: number }[] };
    const viaFrance = queryTable(flat, { table: "first_records", where: [{ column: "place", op: "eq", value: "France" }, { column: "year", op: "lte", value: 1990 }, { column: "species_id", op: "in", value: spain.rows.map((r) => r.species_id) }] }) as { total_rows: number };
    expect(viaFrance.total_rows).toBe((byId("spain-1990s-insects-via-france").gold as { value: number }).value);
    const busiest = queryTable(flat, { table: "first_records", where: [{ column: "year", op: "between", value: [2001, 2010] }], group_by: "place", limit: 1 }) as { groups: { place: string }[] };
    expect(busiest.groups[0].place).toBe("Spain");
  });

  it("refuses a flat query it can't run, with a reason", () => {
    expect(() => queryTable(flat, { table: "routes" })).toThrow(/no table routes/);
    expect(() => queryTable(flat, { table: "places", where: [{ column: "q", op: "eq", value: 1 }] })).toThrow(/not a column/);
    expect(() => queryTable(flat, { table: "places", where: [{ column: "name", op: "like", value: "x" }] })).toThrow(/unknown op/);
    expect(() => queryTable(flat, { table: "species", where: [{ column: "species_id", op: "in", value: Array.from({ length: 1001 }, (_, i) => i) }] })).toThrow(/at most 1,000/);
  });

  it("runs the three arms end to end with the scripted model: the oracle passes, the wrong answers fail", async () => {
    const questions = ["spain-2000-insects-next", "spain-1990s-insects-via-france", "belgium-2000s-via-netherlands-and-france"].map(byId);
    const run = await runEval({ client: fakeClient(questions), model: "claude-sonnet-5-5", maxTokens: 4096, host, flat, taskCapUsd: 0.25, timeoutMs: 120_000, questions, arms: ARMS, reps: 1, maxUsd: 5, spentBefore: 0, concurrency: 3, log: () => {} });
    expect(run.stopped).toBeNull();
    for (const r of run.results) {
      expect(r.status === "answered" || r.status === "no_answer", `${r.arm} ${r.id}: ${r.status} ${r.error ?? ""}`).toBe(true);
      expect(r.pass, `${r.arm} ${r.id}`).toBe(r.arm === "graph");
      if (r.arm !== "none") expect(r.tool_calls.length && r.tool_calls.every((c) => c.ok), `${r.arm} ${r.id}`).toBe(true);
    }
  }, 120_000);

  it("runs the placebo arm end to end: same calls, different tool results, wrong answers", async () => {
    const questions = ["spain-2000-insects-next", "spain-1990s-insects-via-france", "belgium-2000s-via-netherlands-and-france"].map(byId);
    const placeboHost = nodeHost({ graphDir, wasmPath: `${root}apps/web/node_modules/@relate/relate-wasm/relate_bg.wasm`, routesTransform: (f) => shuffleRoutes(f, 267) });
    const run = await runEval({ client: fakeClient(questions), model: "claude-sonnet-5-5", maxTokens: 4096, host, placeboHost, flat, taskCapUsd: 0.25, timeoutMs: 120_000, questions, arms: ["graph", "placebo"], reps: 1, maxUsd: 5, spentBefore: 0, concurrency: 2, log: () => {} });
    expect(run.stopped).toBeNull();
    for (const r of run.results.filter((x) => x.arm === "placebo")) {
      expect(r.pass, r.id).toBe(false);
      expect(r.tool_calls.length && r.tool_calls.every((c) => c.ok), r.id).toBeTruthy();
    }
    const g = run.results.find((x) => x.arm === "graph" && x.id === "spain-2000-insects-next")!;
    const p = run.results.find((x) => x.arm === "placebo" && x.id === "spain-2000-insects-next")!;
    expect(p.tool_calls.map((c) => c.name)).toEqual(g.tool_calls.map((c) => c.name));
    expect(p.tool_calls.map((c) => c.input)).toEqual(g.tool_calls.map((c) => c.input));
    expect(placeboDiffers(run.results).differ).toBeGreaterThan(0);
  }, 180_000);

  it("never goes over budget: tasks that don't fit are skipped, not run", async () => {
    const questions = file.questions.slice(9, 15);
    // a task reserves its whole cap, so with $0.13 and a $0.10 cap one runs at a time, until $0.03 is spent
    const run = await runEval({ client: fakeClient(questions), model: "claude-sonnet-5-5", maxTokens: 4096, host: null, flat, taskCapUsd: 0.1, timeoutMs: 60_000, questions, arms: ["flat", "none"], reps: 1, maxUsd: 0.13, spentBefore: 0, concurrency: 2, log: () => {} });
    expect(run.spent).toBeLessThanOrEqual(0.13);
    expect(run.results.some((r) => r.status === "skipped")).toBe(true);
    expect(run.results.some((r) => r.status !== "skipped")).toBe(true);
    expect(run.stopped).toMatch(/budget/);
  });
});

describe("the arms", () => {
  it("share one system prompt but for the note on their tools", () => {
    for (const a of ARMS) expect(systemFor(a).replace(TOOLS_NOTE[a], "")).toBe(systemFor("graph").replace(TOOLS_NOTE.graph, ""));
    expect(toolsFor("graph")).toHaveLength(13);
    const all = toolsFor("graph", true).map((t) => t.name);
    expect(all).toContain("how_it_could_get_here");
    expect(all.length).toBeGreaterThan(13);
    expect(JSON.stringify(toolsFor("placebo", true))).toBe(JSON.stringify(toolsFor("graph", true)));
    expect(toolsFor("flat").map((t) => t.name)).toEqual(["query_table"]);
    expect(toolsFor("none")).toEqual([]);
  });
  it("gives the placebo arm exactly the graph arm's prompt and tools, and keeps it opt-in", () => {
    expect(systemFor("placebo")).toBe(systemFor("graph"));
    expect(JSON.stringify(toolsFor("placebo"))).toBe(JSON.stringify(toolsFor("graph")));
    expect(ARMS).not.toContain("placebo");
    expect(ALL_ARMS).toContain("placebo");
  });
});

describe("the placebo graph", () => {
  // two groups, three targets: every (group, target) column keeps 3 of the 8 possible sources
  const real: RoutesFile = {
    asOf: 2000,
    routes: [0, 1].flatMap((g) => [0, 1, 2].flatMap((t) => [0, 1, 2].map((k): RoutesFile["routes"][number] => [(t + k + 1) % 9, t, g, 0.01 * (k + 1) + 0.001 * g, k % 2, k]))),
  };
  const shuffled = shuffleRoutes(real, 9);

  it("has the same shape: same targets, groups, flags and strengths, per column", () => {
    expect(shuffled.asOf).toBe(real.asOf);
    expect(shuffled.routes).toHaveLength(real.routes.length);
    real.routes.forEach((r, i) => expect(shuffled.routes[i].slice(1)).toEqual(r.slice(1)));
    const col = (f: RoutesFile, g: number, t: number) => f.routes.filter((r) => r[2] === g && r[1] === t).map((r) => r[3]).sort();
    for (const g of [0, 1]) for (const t of [0, 1, 2]) expect(col(shuffled, g, t)).toEqual(col(real, g, t));
  });

  it("points the strengths at other places: valid, never the target, distinct within a column", () => {
    for (const r of shuffled.routes) {
      expect(r[0]).toBeGreaterThanOrEqual(0);
      expect(r[0]).toBeLessThan(9);
      expect(r[0]).not.toBe(r[1]);
    }
    for (const g of [0, 1]) for (const t of [0, 1, 2]) {
      const src = shuffled.routes.filter((r) => r[2] === g && r[1] === t).map((r) => r[0]);
      expect(new Set(src).size).toBe(src.length);
    }
    expect(shuffled.routes.filter((r, i) => r[0] !== real.routes[i][0]).length).toBeGreaterThan(real.routes.length / 2);
  });

  it("is deterministic in the seed, and a different seed gives a different graph", () => {
    expect(shuffleRoutes(real, 9, PLACEBO_SEED)).toEqual(shuffled);
    expect(shuffleRoutes(real, 9, PLACEBO_SEED + 1)).not.toEqual(shuffled);
    expect(PLACEBO_SEED).toBe(20261203);
  });

  it("is a different graph on the shipped routes, with the same strengths", () => {
    const file = JSON.parse(readFileSync(`${graphDir}routes-2000.json`, "utf8")) as RoutesFile;
    const fake = shuffleRoutes(file, 267);
    expect(fake.routes).toHaveLength(file.routes.length);
    expect(fake.routes.map((r) => r[3]).sort()).toEqual(file.routes.map((r) => r[3]).sort());
    const moved = fake.routes.filter((r, i) => r[0] !== file.routes[i][0]).length;
    expect(moved / file.routes.length).toBeGreaterThan(0.9);
    expect(fake.routes.every((r) => r[0] !== r[1])).toBe(true);
  });
});

describe("cost accounting", () => {
  it("prices a call from the usage counts at the table's prices, per million tokens", () => {
    const p = PRICES["claude-sonnet-5-5"];
    expect(PRICES_AS_OF).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(costOf("claude-sonnet-5-5", { input_tokens: 1_000_000, output_tokens: 0 })).toBeCloseTo(p.input, 9);
    expect(costOf("claude-sonnet-5-5", { input_tokens: 0, output_tokens: 1_000_000 })).toBeCloseTo(p.output, 9);
    expect(costOf("claude-sonnet-5-5", { input_tokens: 1000, output_tokens: 500, cache_creation_input_tokens: 2000, cache_read_input_tokens: 10_000 })).toBeCloseTo((1000 * p.input + 500 * p.output + 2000 * p.cache_write + 10_000 * p.cache_read) / 1e6, 12);
    expect(() => costOf("no-such-model", { input_tokens: 1, output_tokens: 1 })).toThrow(/no price/);
  });
  it("bounds a call before it is made", () => {
    const req = { model: "claude-sonnet-5-5", max_tokens: 4096, messages: [{ role: "user" as const, content: "x".repeat(10_000) }] };
    expect(callCeiling(req)).toBeGreaterThan(costOf("claude-sonnet-5-5", { input_tokens: 2500, output_tokens: 4096 }));
  });
  it("reports tokens and cost per arm and per question", () => {
    const mk = (arm: "graph" | "placebo", cost: number, input: number): never =>
      ({ id: "q", arm, rep: 1, category: "c", status: "answered", pass: true, score: 1, tool_calls: [], usage: { input, output: 10, cache_write: 0, cache_read: 0 }, cost_usd: cost, ms: 1000 }) as never;
    const [g, p] = summarise([mk("graph", 0.01, 100), mk("graph", 0.03, 300), mk("placebo", 0.5, 7)], ["graph", "placebo"]);
    expect(g.cost_usd).toBeCloseTo(0.04, 12);
    expect(g.cost_per_question.mean).toBeCloseTo(0.02, 12);
    expect(g.cost_per_question.median).toBeCloseTo(0.02, 12);
    expect(g.tokens).toEqual({ input: 400, output: 20, cache_write: 0, cache_read: 0 });
    expect(p.cost_per_question.mean).toBe(0.5);
  });
});

describe("the API client", () => {
  const reply = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

  it("stops at once on a refused key, without the key in the message", async () => {
    const key = "sk-ant-test-not-a-real-key";
    const client = anthropicClient(key, { fetch: async () => reply(401, { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }) });
    const err = await checkKey(client, "claude-sonnet-5-5").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    expect((err as ApiError).attempts).toBe(1);
    expect((err as ApiError).message).toMatch(/refused ANTHROPIC_API_KEY \(401/);
    expect((err as ApiError).message).not.toContain(key);
  });

  it("retries an overloaded API, honouring retry-after", async () => {
    let calls = 0;
    const ok = { id: "msg_1", model: "claude-sonnet-5-5", content: [{ type: "text", text: "OK" }], stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 2 } };
    const client = anthropicClient("k", { fetch: async () => (++calls < 3 ? reply(529, { type: "error", error: { type: "overloaded_error", message: "Overloaded" } }, { "retry-after": "0.01" }) : reply(200, ok)) });
    const r = await client.create({ model: "claude-sonnet-5-5", max_tokens: 16, messages: [{ role: "user", content: "hi" }] });
    expect(r.attempts).toBe(3);
    expect(r.response.content[0].text).toBe("OK");
  });
});
