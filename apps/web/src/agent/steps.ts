// What an answer is made of, as the page shows it: the steps (tool calls) in order, each with the
// Relate queries it ran, then the answer. Both answer modes report through the same events.
import { TOOL } from "./registry";
import { within } from "../lib/within";
import { ToolError, type ToolContext, type ToolResult, type TraceQuery } from "./tools";

/** How long one lookup may take before the answer stops with a plain line (lib/within.ts). */
export const TOOL_WAIT = 60_000;

export interface Step {
  id: string;
  tool: string;
  title: string;
  kind: "read" | "action";
  input: Record<string, unknown>;
  status: "running" | "done" | "error";
  queries: TraceQuery[];
  error?: string;
  /** what the tool returned, once it is done: the same compact result the model or the planner read, which the
   *  page draws its visual answers from (ui/agent/visualModel.ts) */
  output?: unknown;
  /** how long the call took in this tab, from start to finish, in ms */
  ms?: number;
  /** the id the answerer gave the call (Claude's tool_use id), which its components bind to (agent/a2ui.ts) */
  callId?: string;
}

export type AgentEvent =
  | { type: "step"; step: Step }
  | { type: "note"; text: string }
  /** components to draw the answer with: an A2UI-style message (agent/a2ui.ts), checked by the page before it is drawn */
  | { type: "ui"; message: unknown }
  | { type: "answer"; text: string };

export type Emit = (e: AgentEvent) => void;

let seq = 0;

/** Run one tool and report it as a step. A tool that refuses its input reports the reason and throws. */
export async function runTool(name: string, input: Record<string, unknown>, ctx: ToolContext, emit: Emit, callId?: string): Promise<ToolResult> {
  const tool = TOOL[name];
  const step: Step = { id: `s${++seq}`, tool: name, title: tool?.title ?? name, kind: tool?.kind ?? "read", input, status: "running", queries: [], ...(callId ? { callId } : {}) };
  emit({ type: "step", step: { ...step } });
  const t0 = performance.now();
  try {
    if (!tool) throw new ToolError(`there is no tool called ${name}`);
    const r = await within(tool.run(input, ctx), TOOL_WAIT, `Relate didn't answer within ${TOOL_WAIT / 1000} s: the graph in this tab is still busy (opening, or loading a year's routes). Ask again in a moment.`);
    emit({ type: "step", step: { ...step, status: "done", queries: r.queries, output: r.output, ms: performance.now() - t0 } });
    ctx.trail?.call({ name, title: step.title, kind: step.kind, input, ok: true, queries: r.queries, output: r.output });
    return r;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    emit({ type: "step", step: { ...step, status: "error", error: message, ms: performance.now() - t0 } });
    ctx.trail?.call({ name, title: step.title, kind: step.kind, input, ok: false, queries: [], error: message });
    throw e;
  }
}
