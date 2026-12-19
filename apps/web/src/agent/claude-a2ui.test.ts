// A model sometimes calls "a2ui" as if it were a tool, instead of ending its answer with a fenced a2ui block. The trace
// used to show that as a refused lookup ("1 refused", a row named a2ui marked Error). The model is a stub here:
// nothing calls the site's /api/claude or Anthropic.
import { afterEach, describe, expect, it, vi } from "vitest";
import { MISPLACED_UI, runClaude, type Block } from "./claude";
import { memoryShortlist } from "./shortlist";
import type { AgentEvent } from "./steps";
import type { ToolContext } from "./tools";

const ctx = { host: {}, shortlist: memoryShortlist(), baseUrl: "https://stowaway.example", offer: () => {} } as unknown as ToolContext;

/** Answer each request with the next reply in turn, and keep what was sent. */
function stub(replies: { content: Block[]; stop_reason: string }[]) {
  const sent: { messages: { role: string; content: unknown }[] }[] = [];
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    const reply = replies[Math.min(sent.length - 1, replies.length - 1)];
    return new Response(JSON.stringify(reply), { status: 200, headers: { "content-type": "application/json" } });
  });
  return sent;
}
afterEach(() => vi.unstubAllGlobals());

const surface = { version: "1.0", createSurface: { surfaceId: "answer", components: [] } };

describe("a call to a2ui as if it were a tool", () => {
  it("isn't shown as a refused step, and Claude is told where the components go", async () => {
    const sent = stub([
      { content: [{ type: "tool_use", id: "toolu_1", name: "a2ui", input: surface }], stop_reason: "tool_use" },
      { content: [{ type: "text", text: "Here is the answer." }], stop_reason: "end_turn" },
    ]);
    const events: AgentEvent[] = [];
    await runClaude({ auth: { kind: "own", key: "test-key" }, model: "claude-sonnet-5-5", history: [], question: "Why is it on the list?", ctx, emit: (e) => events.push(e) });

    expect(events.filter((e) => e.type === "step")).toEqual([]);
    expect(events.find((e) => e.type === "answer")).toMatchObject({ text: "Here is the answer." });

    expect(sent).toHaveLength(2);
    const results = sent[1].messages.at(-1);
    expect(results?.role).toBe("user");
    expect(results?.content).toEqual([{ type: "tool_result", tool_use_id: "toolu_1", content: MISPLACED_UI, is_error: true }]);
  });

  it("still reports a tool that doesn't exist as refused", async () => {
    stub([
      { content: [{ type: "tool_use", id: "toolu_2", name: "no_such_tool", input: {} }], stop_reason: "tool_use" },
      { content: [{ type: "text", text: "Done." }], stop_reason: "end_turn" },
    ]);
    const events: AgentEvent[] = [];
    await runClaude({ auth: { kind: "own", key: "test-key" }, model: "claude-sonnet-5-5", history: [], question: "Anything", ctx, emit: (e) => events.push(e) });
    const steps = events.flatMap((e) => (e.type === "step" ? [e.step] : []));
    expect(steps.at(-1)).toMatchObject({ tool: "no_such_tool", status: "error" });
  });
});
