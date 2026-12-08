// What an answer is made of, as the page shows it: the steps (tool calls) in order, each with the
// Relate queries it ran, then the answer. Both answer modes report through the same events.
import { TOOL } from "./registry";
import { ToolError, type ToolContext, type ToolResult, type TraceQuery } from "./tools";

export interface Step {
  id: string;
  tool: string;
  title: string;
  kind: "read" | "action";
  input: Record<string, unknown>;
  status: "running" | "done" | "error";
  queries: TraceQuery[];
  error?: string;
}

export type AgentEvent =
  | { type: "step"; step: Step }
  | { type: "note"; text: string }
  | { type: "answer"; text: string };

export type Emit = (e: AgentEvent) => void;

let seq = 0;

/** Run one tool and report it as a step. A tool that refuses its input reports the reason and throws. */
export async function runTool(name: string, input: Record<string, unknown>, ctx: ToolContext, emit: Emit): Promise<ToolResult> {
  const tool = TOOL[name];
  const step: Step = { id: `s${++seq}`, tool: name, title: tool?.title ?? name, kind: tool?.kind ?? "read", input, status: "running", queries: [] };
  emit({ type: "step", step: { ...step } });
  try {
    if (!tool) throw new ToolError(`there is no tool called ${name}`);
    const r = await tool.run(input, ctx);
    emit({ type: "step", step: { ...step, status: "done", queries: r.queries } });
    ctx.trail?.call({ name, title: step.title, kind: step.kind, input, ok: true, queries: r.queries, output: r.output });
    return r;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    emit({ type: "step", step: { ...step, status: "error", error: message } });
    ctx.trail?.call({ name, title: step.title, kind: step.kind, input, ok: false, queries: [], error: message });
    throw e;
  }
}
