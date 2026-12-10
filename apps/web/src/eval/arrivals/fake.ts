// The dry run's scripted model: no network, no key. It drives the real tools through the real loop, so the dry run
// checks the tools, the blinding, the loop and the grader together:
//   graph:   calls every graph tool once, takes likely_next's top N (two pages of 50) and answers with them. This is
//            STOWAWAY's own ranking, so its graded hits must equal the registered back-test's (results/scorecard.json).
//   placebo: the same calls on the placebo graph, answers with its likely_next.
//   flat:    a neighbour rule by hand: species in the most other places of the sub-region, minus those already there.
//   none:    codes that don't exist, or no ANSWER line at all.
import type { ApiRequest, Block, ModelClient } from "../model";
import { ApiError } from "../model";
import { N } from "./harness";

function toolResults(req: ApiRequest): Map<string, { name: string; input: Record<string, unknown>; output: unknown }> {
  const uses = new Map<string, { name: string; input: Record<string, unknown> }>();
  const out = new Map<string, { name: string; input: Record<string, unknown>; output: unknown }>();
  for (const m of req.messages) {
    if (typeof m.content === "string") continue;
    for (const b of m.content) {
      if (b.type === "tool_use") uses.set(String(b.id), { name: String(b.name), input: b.input ?? {} });
      if (b.type === "tool_result") {
        const u = uses.get(String(b.tool_use_id));
        if (!u) continue;
        let output: unknown = null;
        try {
          output = JSON.parse(String(b.content));
        } catch {
          output = String(b.content);
        }
        out.set(String(b.tool_use_id), { ...u, output });
      }
    }
  }
  return out;
}

export function fakeArrivalsClient(n = N): ModelClient {
  let k = 0;
  const use = (name: string, input: Record<string, unknown>): Block => ({ type: "tool_use", id: `toolu_fake_${++k}`, name, input });
  return {
    fake: true,
    async create(req, _signal, ctx) {
      const first = req.messages[0];
      const text = typeof first.content === "string" ? first.content : "";
      const place = /Place (P\d{3})/.exec(text)?.[1];
      const sub = /world sub-region: ([^)]+)\)/.exec(text)?.[1];
      if (!place || !sub) throw new ApiError("the fake model got a question it doesn't know", 400, "invalid_request_error", 1);
      const turn = req.messages.filter((m) => m.role === "assistant").length;
      const tools = new Set((req.tools ?? []).map((t) => t.name));
      const arm = tools.has("query_table") ? "flat" : tools.size ? (ctx?.arm === "placebo" ? "placebo" : "graph") : "none";
      const got = [...toolResults(req).values()];
      let content: Block[];
      if (arm === "graph" || arm === "placebo") {
        if (turn === 0) {
          content = [
            { type: "text", text: "Looking at the place, its records and its routes." },
            use("place_summary", { place }),
            use("list_places", { subregion: sub, limit: 5 }),
            use("records_in", { place, limit: 5 }),
            use("routes_into", { place, limit: 5 }),
            use("likely_next", { place, limit: 50, offset: 0 }),
            use("likely_next", { place, limit: 50, offset: 50 }),
          ];
        } else if (turn === 1) {
          const ranked = got.filter((g) => g.name === "likely_next").flatMap((g) => (g.output as { species: { species: string }[] }).species.map((s) => s.species));
          content = [
            use("species_records", { species: ranked[0] }),
            use("run_cypher", { query: "MATCH (s:Species)-[r:RECORDED_IN]->(p:Place {code: $p}) RETURN s.code AS species, r.year AS year ORDER BY year DESC, species LIMIT 5", params: { p: place } }),
          ];
        } else {
          const ranked = got
            .filter((g) => g.name === "likely_next")
            .flatMap((g) => (g.output as { species: { rank: number; species: string }[] }).species)
            .sort((a, b) => a.rank - b.rank)
            .map((s) => s.species);
          content = [{ type: "text", text: `The route graph's list.\n\nANSWER: ${ranked.slice(0, n).join("; ")}` }];
        }
      } else if (arm === "flat") {
        if (turn === 0) {
          content = [
            use("query_table", {
              table: "first_records",
              where: [
                { column: "subregion", op: "eq", value: sub },
                { column: "place", op: "ne", value: place },
              ],
              group_by: "species",
              limit: 200,
            }),
          ];
        } else if (turn === 1) {
          const groups = (got[0].output as { groups: { species: string }[] }).groups.map((g) => g.species);
          content = [
            use("query_table", {
              table: "first_records",
              where: [
                { column: "place", op: "eq", value: place },
                { column: "species", op: "in", value: groups },
              ],
              columns: ["species"],
              limit: 200,
            }),
          ];
        } else {
          const groups = (got[0].output as { groups: { species: string }[] }).groups.map((g) => g.species);
          const there = new Set((got[1].output as { rows: { species: string }[] }).rows.map((r) => r.species));
          content = [{ type: "text", text: `Most widespread in the sub-region.\n\nANSWER: ${groups.filter((s) => !there.has(s)).slice(0, n).join("; ")}` }];
        }
      } else {
        content = [{ type: "text", text: k++ % 2 ? "I can't say without records." : "ANSWER: S01234; S05678; S00042" }];
      }
      const usage = { input_tokens: Math.ceil(JSON.stringify(req).length / 4), output_tokens: Math.ceil(JSON.stringify(content).length / 4), cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
      return {
        response: { id: `msg_fake_${k}`, model: req.model, content, stop_reason: content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn", usage },
        attempts: 1,
        ms: 0,
      };
    },
  };
}
