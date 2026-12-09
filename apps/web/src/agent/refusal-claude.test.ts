// Claude is told what the graph cannot answer (claude.ts SYSTEM), and the app passes whatever it answers through
// unchanged. The model is replaced by a stub here: nothing calls the site's /api/claude or Anthropic.
import { afterEach, describe, expect, it, vi } from "vitest";
import { runClaude, SITE_SYSTEM, type Block } from "./claude";
import { memoryShortlist } from "./shortlist";
import type { AgentEvent } from "./steps";
import type { ToolContext } from "./tools";

const ctx = { host: {}, shortlist: memoryShortlist(), baseUrl: "https://stowaway.example", offer: () => {} } as unknown as ToolContext;

function stub(reply: Block[]) {
  const sent: { system: string; messages: { content: unknown }[] }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ content: reply, stop_reason: "end_turn" }), { status: 200, headers: { "content-type": "application/json" } });
  });
  return sent;
}
afterEach(() => vi.unstubAllGlobals());

const CASES: [string, RegExp][] = [
  ["How damaging is the harlequin ladybird?", /Harm, damage, impact, danger/],
  ["How do I get rid of lantana?", /Control, eradication, treatment, management, laws or rules/],
  ["What will the Asian tiger mosquito cost Spain?", /Costs, prices, budgets, economic loss/],
  ["Is the Asian tiger mosquito established in Spain?", /first records \(the year a species was first recorded in a place\), not establishment/],
  ["What will arrive in Kenya in 2035?", /A year after 2023 \(the records end there\)/],
  ["What should Narnia watch for?", /A place or species that find_place or find_species cannot find/],
];

describe("Claude's prompt says what the graph cannot answer", () => {
  it("opens a refusal the same way and forbids filling the gap from general knowledge", () => {
    expect(SITE_SYSTEM).toContain('Open with "I can\'t answer that from the graph."');
    expect(SITE_SYSTEM).toContain("never fill the gap from general knowledge");
  });

  for (const [question, rule] of CASES) {
    it(`sends the rule for: ${question}`, async () => {
      const sent = stub([{ type: "text", text: "I can't answer that from the graph. It has first records only." }]);
      const events: AgentEvent[] = [];
      await runClaude({ auth: { kind: "own", key: "test-key" }, model: "claude-sonnet-5-5", history: [], question, ctx, emit: (e) => events.push(e) });
      expect(sent).toHaveLength(1);
      expect(sent[0].system).toMatch(rule);
      expect(sent[0].messages.at(-1)?.content).toBe(question);
      expect(events.find((e) => e.type === "answer")).toMatchObject({ text: "I can't answer that from the graph. It has first records only." });
    });
  }
});
